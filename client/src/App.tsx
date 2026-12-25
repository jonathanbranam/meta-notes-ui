import { createContext, type CSSProperties, type PointerEvent as ReactPointerEvent, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { decodeAgain, headingSlug, parseHash } from "../../shared/links";
import type { BacklinksResponse, ChangeEvent, CommitStatus, NoteResponse, TreeNode } from "../../shared/types";
import { isOpen, metaNotes, statusName, parseFrontmatter, valueSegments, type PropValue, type RenderContext } from "./markdown";
import { clampTreeWidth, readTreePane, writeTreePane } from "./tree-pane";
import { isNewVersion } from "./version";
import { joinLoads } from "./join-loads";
import { AddTask } from "./AddTask";
import { TimeLogPanel } from "./TimeLog";
import { EditableCell, rowCells } from "./TimeCell";
import { dailyPath, neighbours } from "./neighbours";
import { Menu, useAlerts } from "./Menu";
import { dayLink, logoutItem } from "./menu-items";
import { TagView } from "./TagView";
import { TasksView } from "./TasksView";
import { tagFromPath } from "./tag-view";
import { ListsView } from "./ListsView";
import { locateLine, sourcePath, type ListSource } from "./lists";
import { MessageSheet } from "./MessageSheet";
import { TabBar } from "./TabBar";
import { NowView } from "./NowView";
import { WeekView } from "./WeekView";
import { parseWeekPath, WEEK_PATH, weekPath } from "./week";
import { isDedicated, isMobileWidth, LISTS_PATH, listOf, messageSite, NOW_TAB_PATH, pageForTab, remember, TASKS_TAB_PATH, tabOf, topBarShows, type TabMemory } from "./tabs";
import { FiredAlerts, TODAY_PATH, TodayView, useToday } from "./TodayView";
import { embedImages, fileUrl, flattenFiles, frontmatterLines, isImage, isNote, quickOpen, resolveFile, stripFrontmatter, visibleTree } from "./notes";
import { readLastPage, startHash, writeLastPage } from "./last-page";

const pad = (n: number) => String(n).padStart(2, "0");
/** Submits a form as a navigation (a Menu item's run); the server answers with a redirect. */
function submitForm(action: string, method: string) {
  const form = document.createElement("form");
  form.method = method.toLowerCase();
  form.action = action;
  document.body.append(form);
  form.submit();
}
function clock(d: Date) {
  return { today: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, nowMinutes: d.getHours() * 60 + d.getMinutes() };
}

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`${res.status}`);
  return (await res.json()) as T;
}

/** POST JSON to an edit route; a refusal comes back as `{ok: false, error, current?}`. */
async function postJson(url: string, body: unknown): Promise<{ ok: boolean; error?: string; current?: unknown }> {
  try {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return (await res.json()) as { ok: boolean; error?: string; current?: unknown };
  } catch {
    return { ok: false, error: "Cannot reach the server" };
  }
}

interface Edit {
  /** File lines, 1-based inclusive. */
  from: number;
  to: number;
  /** The lines as loaded. */
  expect: string;
  /** Set when a save was refused: the lines as they are now. */
  current?: string;
  error?: string;
}

interface EditApi {
  path: string;
  /** The note's lines, for the raw text of a Time Block cell. */
  lines: string[];
  lineOffset: number;
  edit: Edit | null;
  start: (from: number, to: number) => void;
  save: (draft: string) => void;
  cancel: () => void;
  toggleTask: (line: number, status: string) => void;
  setStatus: (line: number, status: string) => void;
}
const EditCtx = createContext<EditApi | null>(null);

function Editor({ edit, onSave, onCancel }: { edit: Edit; onSave: (draft: string) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState(edit.expect);
  return (
    <div className="editor">
      <textarea autoFocus value={draft} rows={Math.max(3, draft.split("\n").length + 1)} onChange={(e) => setDraft(e.target.value)} />
      {edit.error && <p className="error">{edit.error}</p>}
      {edit.current !== undefined && (
        <div className="conflict">
          <p>This changed while you were editing. It is now:</p>
          <pre>{edit.current}</pre>
        </div>
      )}
      <button onClick={() => onSave(draft)}>{edit.current !== undefined ? "Save over it" : "Save"}</button>
      <button onClick={onCancel}>Cancel</button>
    </div>
  );
}

/** A frontmatter value: lists as lists, maps as nested properties, `[[links]]` as links. */
function PropView({ value, ctx }: { value: PropValue; ctx: RenderContext }) {
  if (typeof value === "string")
    return (
      <>
        {valueSegments(value, ctx).map((s, i) =>
          s.href ? (
            <a key={i} href={s.href} className="wikilink">{s.text}</a>
          ) : s.missing ? (
            <span key={i} className="wikilink missing" title="No such note">{s.text}</span>
          ) : (
            s.text
          ),
        )}
      </>
    );
  if (Array.isArray(value))
    return (
      <ul className="prop-list">
        {value.map((v, i) => (
          <li key={i}><PropView value={v} ctx={ctx} /></li>
        ))}
      </ul>
    );
  return (
    <dl className="prop-map">
      {Object.entries(value).map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd><PropView value={v} ctx={ctx} /></dd>
        </div>
      ))}
    </dl>
  );
}

type BlockProps = { node?: { position?: { start: { line: number }; end: { line: number } } }; children?: ReactNode } & Record<string, unknown>;

/** The statuses the picker offers: the character `meta-notes task update --status` takes, and its label. */
const STATUS_OPTIONS: [string, string][] = [[" ", "Open"], ["x", "Done"], [">", "Rescheduled"], ["-", "Canceled"], ["o", "Partial"]];
const STATUS_CHAR: Record<string, string> = { from: "<", open: " ", done: "x", moved: ">", canceled: "-", partial: "o" };

/** A paragraph, list item or table: double-click opens its raw lines for editing; clicking a task's box toggles it. */
function block(Tag: "p" | "li" | "table") {
  return function Block({ node, children, ...rest }: BlockProps) {
    const api = useContext(EditCtx)!;
    const pos = node?.position;
    if (!pos) return <Tag {...(rest as object)}>{children}</Tag>;
    const from = pos.start.line + api.lineOffset;
    const to = pos.end.line + api.lineOffset;
    if (api.edit && api.edit.from === from && api.edit.to === to) return <Editor edit={api.edit} onSave={api.save} onCancel={api.cancel} />;
    const status = rest["data-status"] as string | undefined;
    return (
      <Tag
        {...(rest as object)}
        data-line={from}
        onDoubleClick={(e: React.MouseEvent) => {
          e.stopPropagation();
          api.start(from, to);
        }}
        onClick={
          Tag === "li" && status !== undefined
            ? (e: React.MouseEvent) => {
                // The box is the item's ::before, so a click on the item itself.
                if (e.target === e.currentTarget) api.toggleTask(from, status);
              }
            : undefined
        }
      >
        {children}
        {Tag === "li" && status !== undefined && (
          <select
            className="status-pick"
            aria-label="Task status"
            value={STATUS_CHAR[statusName(status)]}
            onChange={(e) => api.setStatus(from, e.target.value)}
          >
            {STATUS_OPTIONS.map(([c, label]) => (
              <option key={c} value={c}>{label}</option>
            ))}
            {statusName(status) === "from" && <option value="<" disabled>Copy</option>}
          </select>
        )}
      </Tag>
    );
  };
}
/** A Time Block Plan or Actual cell (marked `data-col` by the renderer): tap to edit it through `time-block update`. */
function TimeBlockCell({ node, children, ...rest }: BlockProps) {
  const api = useContext(EditCtx)!;
  const col = rest["data-col"] as "plan" | "actual" | undefined;
  const line = node?.position ? node.position.start.line + api.lineOffset : 0;
  const cells = col && line ? rowCells(api.lines[line - 1] ?? "") : [];
  if (!col || !cells.length) return <td {...(rest as object)}>{children}</td>;
  return (
    <EditableCell path={api.path} time={cells[0]} column={col} text={cells[col === "plan" ? 1 : 2] ?? ""}>
      {children}
    </EditableCell>
  );
}
/** A marked `#tag` links to its task view (hash `tag/<name>`); other spans pass through. */
function Span({ node: _node, ...rest }: BlockProps) {
  const tag = rest["data-tag"] as string | undefined;
  if (!tag) return <span {...(rest as object)} />;
  const { children, className } = rest as { children?: React.ReactNode; className?: string };
  return <a className={className} href={`#tag/${encodeURIComponent(tag)}`}>{children}</a>;
}
const COMPONENTS = { p: block("p"), li: block("li"), table: block("table"), td: TimeBlockCell, span: Span } as unknown as Components;

/** A file that is not a note: images inline, text as text, PDFs and the rest as links to the raw file. */
function FileView({ path }: { path: string }) {
  const [text, setText] = useState<string | null>(null);
  const isText = path.endsWith(".txt");
  useEffect(() => {
    setText(null);
    if (isText) fetch(fileUrl(path)).then((r) => r.text()).then(setText).catch(() => setText("Cannot read the file"));
  }, [path, isText]);
  return (
    <article className="note">
      {isImage(path) ? (
        <img className="file-image" src={fileUrl(path)} alt={path} />
      ) : isText ? (
        <pre>{text ?? ""}</pre>
      ) : (
        <p>
          <a href={fileUrl(path)} target="_blank" rel="noreferrer" {...(path.endsWith(".pdf") ? {} : { download: path.split("/").pop() })}>
            {path.endsWith(".pdf") ? "Open the PDF" : "Download"} {path.split("/").pop()}
          </a>
        </p>
      )}
    </article>
  );
}

function TreeView({ nodes, current, onOpen }: { nodes: TreeNode[]; current: string; onOpen: (p: string) => void }) {
  return (
    <ul className="tree">
      {nodes.map((n) =>
        n.type === "dir" ? (
          <Folder key={n.path} node={n} current={current} onOpen={onOpen} />
        ) : (
          <li key={n.path}>
            <button className={n.path === current ? "file current" : "file"} onClick={() => onOpen(n.path)}>
              {n.name.replace(/\.md$/, "")}
            </button>
          </li>
        ),
      )}
    </ul>
  );
}

function Folder({ node, current, onOpen }: { node: TreeNode; current: string; onOpen: (p: string) => void }) {
  const [open, setOpen] = useState(current.startsWith(node.path + "/"));
  return (
    <li>
      <button className="folder" onClick={() => setOpen(!open)}>
        {open ? "▾" : "▸"} {node.name}
      </button>
      {open && <TreeView nodes={node.children ?? []} current={current} onOpen={onOpen} />}
    </li>
  );
}

function QuickOpen({ files, onOpen, onClose }: { files: TreeNode[]; onOpen: (p: string) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const hits = useMemo(() => quickOpen(files, query), [files, query]);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="quick" onClick={(e) => e.stopPropagation()}>
        <input
          autoFocus
          placeholder="Open note by name…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") onClose();
            if (e.key === "Enter" && hits[0]) onOpen(hits[0].path);
          }}
        />
        <ul>
          {hits.map((f) => (
            <li key={f.path}>
              <button onClick={() => onOpen(f.path)}>{f.path.replace(/\.md$/, "")}</button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function App() {
  const [tree, setTree] = useState<TreeNode[]>([]);
  const [target, setTarget] = useState(() => parseHash(startHash(decodeURIComponent(location.hash.slice(1)), readLastPage(), TODAY_PATH)));
  const path = target.path;
  // The stored page a fresh start opened, until the tree shows whether it still exists.
  const unchecked = useRef(!location.hash.slice(1) && path !== TODAY_PATH && !path.startsWith(WEEK_PATH) && !tagFromPath(path) && tabOf(path) === "home" ? path : null);
  const [note, setNote] = useState<NoteResponse | null>(null);
  const [error, setError] = useState("");
  const [drawer, setDrawer] = useState(false);
  const [pane, setPane] = useState(readTreePane);
  useEffect(() => writeTreePane(pane), [pane]);
  // Drag the tree's right edge: the width follows the pointer, kept within the min and max.
  const startResize = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const move = (m: PointerEvent) => setPane((p) => ({ ...p, width: clampTreeWidth(m.clientX) }));
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  // The bottom tab bar is for a phone only; each tab keeps the page it last showed.
  const [mobile, setMobile] = useState(() => isMobileWidth(window.innerWidth));
  useEffect(() => {
    const q = window.matchMedia("(max-width: 720px)");
    const on = () => setMobile(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  const [tabMem, setTabMem] = useState<TabMemory>(() => remember({ now: NOW_TAB_PATH, home: TODAY_PATH, lists: LISTS_PATH, tasks: TASKS_TAB_PATH }, path));
  useEffect(() => setTabMem((m) => remember(m, path)), [path]);
  const onLists = tabOf(path) === "lists";
  const onNow = path === NOW_TAB_PATH;
  const onTasks = path === TASKS_TAB_PATH;
  // On a phone the top bar is for Home only; Now and Lists put the Message button on the page (tabs spec).
  const barShows = topBarShows(mobile, tabOf(path));
  const messageOnPage = messageSite(mobile, tabOf(path)) === "page";
  const onWeek = path === WEEK_PATH || path.startsWith(`${WEEK_PATH}?`);
  const [loggedIn, setLoggedIn] = useState(false);
  const [canMessage, setCanMessage] = useState(false);
  const [composing, setComposing] = useState(false);
  const [sentNote, setSentNote] = useState(false);
  const [stale, setStale] = useState(false);
  // Why the server could not commit or push the UI's changes; "" when it could.
  const [commitError, setCommitError] = useState("");
  const checkVersion = useCallback(
    () => getJson<{ version?: string }>("/api/version").then((v) => setStale(isNewVersion(__APP_VERSION__, v.version)), () => {}),
    [],
  );
  useEffect(() => {
    const onVisible = () => document.visibilityState === "visible" && void checkVersion();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [checkVersion]);
  useEffect(() => {
    getJson<{ login?: boolean; message?: boolean }>("/api/version").then(
      (v) => {
        setLoggedIn(v.login === true);
        setCanMessage(v.message === true);
      },
      () => {},
    );
  }, []);
  const [quick, setQuick] = useState(false);
  const [backlinks, setBacklinks] = useState<string[]>([]);
  const [now, setNow] = useState(() => new Date());
  const [refreshKey, setRefreshKey] = useState(0);
  const todayState = useToday(refreshKey, now);
  const alerts = useAlerts();
  const pathRef = useRef(path);
  pathRef.current = path;

  const loadTree = useCallback(
    () =>
      // Joined loads wait for this one, so it must not hang for ever.
      getJson<TreeNode[]>("/api/tree", { signal: AbortSignal.timeout(60_000) })
        .then((t) => {
          setTree(t);
          // A stored page that is gone from the root opens Today instead (design/specs/lastpage.md).
          const stored = unchecked.current;
          if (stored === null) return;
          unchecked.current = null;
          if (flattenFiles(t).some((f) => f.path === stored)) return;
          history.replaceState(null, "", `#${encodeURIComponent(TODAY_PATH)}`);
          setTarget({ path: TODAY_PATH });
          setError("");
        })
        .catch(() => {}),
    [],
  );
  const loadNote = useCallback(() => {
    const p = pathRef.current;
    if (!p || p === TODAY_PATH || p === NOW_TAB_PATH || p.startsWith(WEEK_PATH) || tabOf(p) === "lists" || !isNote(p)) return setNote(null);
    const fail = () => {
      setNote(null);
      if (pathRef.current === p) setError(`Cannot open ${p}`);
    };
    getJson<NoteResponse>(`/api/note?path=${encodeURIComponent(p)}`)
      .then((n) => {
        setNote(n);
        setError("");
      })
      .catch(() => {
        // An address that arrived double-encoded: try the path decoded once more (design/specs/rendering.md).
        const again = decodeAgain(p);
        if (again === null) return fail();
        getJson<NoteResponse>(`/api/note?path=${encodeURIComponent(again)}`).then((n) => {
          if (pathRef.current !== p) return;
          // Correct the address in place: the decoded path, and the heading part kept as it was typed.
          const raw = location.hash.slice(1);
          const i = raw.indexOf("#");
          history.replaceState(null, "", `#${encodeURIComponent(again).replace(/%2F/g, "/")}${i === -1 ? "" : raw.slice(i)}`);
          setTarget((t) => (t.path === p ? { ...t, path: again } : t));
          setNote(n);
          setError("");
        }, fail);
      });
  }, []);

  const loadBacklinks = useCallback(async () => {
    const p = pathRef.current;
    if (!p || p === TODAY_PATH || p === NOW_TAB_PATH || p.startsWith(WEEK_PATH) || tabOf(p) === "lists" || !isNote(p)) return setBacklinks([]);
    // A reply for a page since left is dropped; the load remembered for the new page follows.
    const show = (list: string[]) => void (pathRef.current === p && setBacklinks(list));
    await getJson<BacklinksResponse>(`/api/backlinks?path=${encodeURIComponent(p)}`, { signal: AbortSignal.timeout(60_000) })
      .then((b) => show(b.backlinks))
      .catch(() => show([]));
  }, []);
  // A burst of changes asks for these once per file; the loads are joined.
  const [treeLoads] = useState(() => joinLoads(loadTree));
  const [backlinkLoads] = useState(() => joinLoads(loadBacklinks));

  // Opens a list item's source task on Home, scrolled to its line once the note shows.
  const [focus, setFocus] = useState<{ path: string; src: ListSource } | null>(null);
  const goList = useCallback((p: string, replace?: boolean) => {
    if (replace) history.replaceState(null, "", `#${encodeURIComponent(p).replace(/%2F/g, "/")}`);
    else location.hash = encodeURIComponent(p).replace(/%2F/g, "/");
    setTarget({ path: p });
  }, []);
  const openSource = useCallback((src: ListSource) => {
    const p = sourcePath(src);
    setFocus({ path: p, src });
    location.hash = encodeURIComponent(p).replace(/%2F/g, "/");
    setTarget({ path: p });
  }, []);
  useEffect(() => {
    if (!focus || !note || note.path !== path || focus.path !== path) return;
    const line = locateLine(note.text, focus.src);
    const el = document.querySelector<HTMLElement>(`article.note [data-line="${line}"]`);
    el?.scrollIntoView({ block: "center" });
    el?.classList.add("focus-line");
    setFocus(null);
  }, [focus, note, path]);

  const open = useCallback((p: string) => {
    // the week page keeps a readable query in the hash: `#!week?start=...&days=5`
    location.hash = encodeURIComponent(p).replace(/%2F/g, "/").replace(/%3F/g, "?").replace(/%3D/g, "=").replace(/%26/g, "&");
    setTarget({ path: p });
    setDrawer(false);
    setQuick(false);
  }, []);

  useEffect(() => {
    const onHash = () => setTarget(parseHash(decodeURIComponent(location.hash.slice(1))));
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // Scrolls to a `[[path#heading]]` link's heading once the note is shown. Both sides go through the slug,
  // so an address typed as "#Zeal" finds the "## Zeal" heading as a wiki link's "#zeal" does.
  useEffect(() => {
    if (!target.heading || !note || note.path !== path) return;
    const want = headingSlug(target.heading);
    const h = [...document.querySelectorAll<HTMLElement>("article.note :is(h1,h2,h3,h4,h5,h6)")].find((e) => headingSlug(e.textContent ?? "") === want);
    h?.scrollIntoView();
  }, [target, note, path]);

  useEffect(loadNote, [path, loadNote]);
  useEffect(() => {
    setBacklinks([]);
    backlinkLoads.now();
  }, [path, backlinkLoads]);
  useEffect(() => {
    if (path) writeLastPage(path);
  }, [path]);
  // Keeps the Time Block's current row on the right quarter hour.
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => treeLoads.now(), [treeLoads]);

  // Live updates: re-fetch the tree on add/remove and the open note when it changes. Backlinks only
  // when a note may have changed them; after a reconnect (events were missed) everything is re-fetched.
  useEffect(() => {
    const es = new EventSource("/api/events");
    let opened = false;
    es.onopen = () => {
      if (opened) {
        void checkVersion();
        treeLoads.soon();
        loadNote();
        backlinkLoads.soon();
        setRefreshKey((k) => k + 1);
      }
      opened = true;
    };
    es.addEventListener("commit", (m) => setCommitError((JSON.parse(m.data) as CommitStatus).error ?? ""));
    es.onmessage = (m) => {
      const e = JSON.parse(m.data) as ChangeEvent;
      // A changed .gitignore changes what quick open offers, which the tree carries.
      if (e.type !== "changed" || e.path.endsWith(".gitignore")) treeLoads.soon();
      if (e.path === pathRef.current) loadNote();
      setRefreshKey((k) => k + 1);
      if (e.path.endsWith(".md")) backlinkLoads.soon();
    };
    return () => es.close();
  }, [treeLoads, loadNote, backlinkLoads, checkVersion]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setQuick(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const [edit, setEdit] = useState<Edit | null>(null);
  useEffect(() => setEdit(null), [path]);
  // A disk change under an open editor shows as a conflict at once; the draft stays.
  useEffect(() => {
    if (!note) return;
    const lines = note.text.split("\n");
    setEdit((ed) => {
      if (!ed) return ed;
      const cur = lines.slice(ed.from - 1, ed.to).join("\n");
      return cur === ed.expect ? ed : { ...ed, expect: cur, current: cur, error: undefined };
    });
  }, [note]);
  const editApi = useMemo<EditApi>(() => {
    const lines = note ? note.text.split("\n") : [];
    const text = (from: number, to: number) => lines.slice(from - 1, to).join("\n");
    const setTaskStatus = async (line: number, status: string) => {
      const r = await postJson("/api/task", { path, line, expect: lines[line - 1], status });
      if (!r.ok) setError(r.error ?? "Cannot update the task");
      loadNote();
    };
    return {
      path,
      lines,
      lineOffset: note ? frontmatterLines(note.text) : 0,
      edit,
      start: (from, to) => setEdit({ from, to, expect: text(from, to) }),
      cancel: () => setEdit(null),
      save: async (draft) => {
        if (!edit) return;
        const r = await postJson("/api/write", { path, from: edit.from, to: edit.to, expect: edit.expect, text: draft });
        if (r.ok) {
          setEdit(null);
          loadNote();
        } else if (Array.isArray(r.current)) {
          // Refused: show what is there now; "Save over it" retries against that.
          const current = (r.current as string[]).join("\n");
          setEdit({ ...edit, expect: current, current, error: undefined });
        } else setEdit({ ...edit, error: r.error ?? "Save failed" });
      },
      toggleTask: (line, status) => setTaskStatus(line, isOpen(status) ? "x" : " "),
      setStatus: (line, status) => setTaskStatus(line, status),
    };
  }, [note, edit, path, loadNote]);

  const newNote = async () => {
    const dir = path.includes("/") ? path.slice(0, path.lastIndexOf("/") + 1) : "";
    const name = window.prompt("New note path (from the notes root):", dir);
    if (!name) return;
    const rel = name.endsWith(".md") ? name : `${name}.md`;
    const r = await postJson("/api/new", { path: rel });
    if (r.ok) open(rel);
    else setError(r.error ?? "Cannot create the note");
  };

  const files = useMemo(() => flattenFiles(tree), [tree]);
  const shownTree = useMemo(() => visibleTree(tree), [tree]);
  const filePaths = useMemo(() => new Set(files.map((f) => f.path)), [files]);
  const { today, nowMinutes } = clock(now);
  const [tagAliases, setTagAliases] = useState<Record<string, string>>({});
  useEffect(() => {
    getJson<Record<string, string>>("/api/tag-aliases").then(setTagAliases).catch(() => {});
  }, []);
  const ctx = useMemo(() => ({ path, files: filePaths, today, nowMinutes, tagAliases }), [path, filePaths, today, nowMinutes, tagAliases]);
  // Markdown images: a src relative to the note (or the root) becomes a raw-file URL.
  const components = useMemo(
    () => ({
      ...COMPONENTS,
      img: ({ src, alt }: { src?: string; alt?: string }) => {
        const found = src && !/^([a-z]+:|\/)/i.test(src) ? resolveFile(decodeURIComponent(src), path, filePaths) : null;
        return <img src={found ? fileUrl(found) : src} alt={alt ?? ""} />;
      },
    }) as Components,
    [path, filePaths],
  );
  const plugins = useMemo(() => [remarkGfm, metaNotes(ctx)], [ctx]);
  const props = useMemo(() => (note ? parseFrontmatter(note.text) : []), [note]);

  // On Today, step from today's daily note (which may not exist yet).
  const current = path === TODAY_PATH ? (todayState.data?.daily?.path ?? dailyPath(now)) : path;
  const near = useMemo(
    () => (current && (path === TODAY_PATH || isNote(path)) ? neighbours(current, filePaths) : { prev: null, next: null }),
    [current, path, filePaths],
  );
  const out = logoutItem(loggedIn);
  const link = dayLink(path === TODAY_PATH, path, todayState.data?.daily?.path ?? null);
  const openToday = () => open(TODAY_PATH);
  const openDaily = () =>
    getJson<{ path: string; exists: boolean }>("/api/daily")
      .then((d) => (d.exists ? open(d.path) : setError("No daily note for today yet")))
      .catch(() => setError("Cannot find today's daily note"));

  return (
    <div
      className={`${pane.collapsed ? "app tree-collapsed" : "app"}${isDedicated(path) ? " dedicated" : ""}`}
      style={{ "--tree-w": `${pane.width}px` } as CSSProperties}
    >
      <header className={barShows ? undefined : "bar-off"}>
        <button className="menu" onClick={() => setDrawer(!drawer)} aria-label="Files">
          ☰
        </button>
        <button className="nav" onClick={() => history.back()} aria-label="Back">
          &lt;
        </button>
        <button className="nav" onClick={() => history.forward()} aria-label="Forward">
          &gt;
        </button>
        <button onClick={openToday}>Today</button>
        {!mobile && <button onClick={() => open(NOW_TAB_PATH)}>Now</button>}
        {!mobile && <button onClick={() => open(weekPath(parseWeekPath(WEEK_PATH, clock(now).today)))}>Week</button>}
        {canMessage && !messageOnPage && <button onClick={() => setComposing(true)}>Message</button>}
        {sentNote && !messageOnPage && <span className="hint">Message sent</span>}
        <Menu
          alerts={alerts}
          items={[
            { label: "Open…", run: () => setQuick(true) },
            { label: "New", run: newNote },
            { label: "Reload", run: () => location.reload() },
            { label: "Daily", run: openDaily },
            { label: "Tasks", run: () => open(TASKS_TAB_PATH) },
            ...(out ? [{ label: out.label, run: () => submitForm(out.action, out.method) }] : []),
          ]}
        />
        <div className="titlebar">
          <button disabled={!near.prev} onClick={() => near.prev && open(near.prev)} aria-label="Previous note" title={near.prev ?? undefined}>
            &lsaquo;
          </button>
          <button disabled={!near.next} onClick={() => near.next && open(near.next)} aria-label="Next note" title={near.next ?? undefined}>
            &rsaquo;
          </button>
          <span className="title">{path === TODAY_PATH ? "Today" : onNow ? "Now" : onWeek ? "Week" : onTasks ? "Tasks" : onLists ? "Lists" : tagFromPath(path) ? `#${tagFromPath(path)}` : path.replace(/\.md$/, "") || "meta-notes"}</span>
        </div>
      </header>
      {stale && (
        <button className="update-bar" onClick={() => location.reload()}>
          New version - tap to reload
        </button>
      )}
      <nav className={drawer ? "drawer open" : "drawer"}>
        <button className="tree-collapse" onClick={() => setPane({ ...pane, collapsed: true })} aria-label="Hide the file tree">
          &lt;&lt;
        </button>
        <TreeView nodes={shownTree} current={path} onOpen={open} />
      </nav>
      <div className="tree-resize" onPointerDown={startResize} role="separator" aria-label="Resize the file tree" />
      {pane.collapsed && (
        <button className="tree-expand" onClick={() => setPane({ ...pane, collapsed: false })} aria-label="Show the file tree">
          &gt;&gt;
        </button>
      )}
      {drawer && <div className="scrim" onClick={() => setDrawer(false)} />}
      <main>
        {commitError && (
          <p className="error commit-error" role="alert">
            Changes are saved but not synced to git; retried after the next edit.
            <br />
            {commitError}
          </p>
        )}
        <FiredAlerts fired={todayState.fired} dismiss={todayState.dismiss} snooze={todayState.snooze} />
        {error && <p className="error">{error}</p>}
        {messageOnPage && canMessage && (
          <p className="page-actions">
            <button onClick={() => setComposing(true)}>Message</button>
            {sentNote && <span className="hint">Message sent</span>}
          </p>
        )}
        {onWeek ? (
          <WeekView page={parseWeekPath(path, today)} today={today} nowMin={nowMinutes} refreshKey={refreshKey} go={open} />
        ) : onNow ? (
          <NowView today={todayState} canMessage={canMessage} send={(body) => postJson("/api/message", { body })} />
        ) : onTasks ? (
          <TasksView today={today} refreshKey={refreshKey} open={open} ctxFor={(p) => ({ path: p, files: filePaths, today, nowMinutes, tagAliases })} />
        ) : onLists ? (
          <ListsView path={path} refreshKey={refreshKey} go={goList} openSource={openSource} />
        ) : path === TODAY_PATH ? (
          <TodayView today={todayState} alerts={alerts} now={now} open={open} files={filePaths} />
        ) : tagFromPath(path) ? (
          <TagView tag={tagFromPath(path)!} refreshKey={refreshKey} open={open} ctxFor={(p) => ({ path: p, files: filePaths, today, nowMinutes, tagAliases })} />
        ) : path && !isNote(path) ? (
          <FileView path={path} />
        ) : note ? (
          <article className="note">
            {link && path !== TODAY_PATH && (
              <p>
                <button onClick={openToday}>{link.label}</button>
              </p>
            )}
            {props.length > 0 && (
              <dl className="props">
                {props.map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>
                      <PropView value={v} ctx={ctx} />
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            <EditCtx.Provider value={editApi}>
              <ReactMarkdown remarkPlugins={plugins} components={components}>
                {embedImages(stripFrontmatter(note.text), path, filePaths)}
              </ReactMarkdown>
            </EditCtx.Provider>
            <TimeLogPanel path={path} text={note.text} />
            <AddTask path={path} />
            {backlinks.length > 0 && (
              <section className="backlinks">
                <h4>Backlinks</h4>
                <ul>
                  {backlinks.map((b) => (
                    <li key={b}>
                      <a href={`#${encodeURIComponent(b).replace(/%2F/g, "/")}`}>{b.replace(/\.md$/, "")}</a>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </article>
        ) : (
          !error && <p className="hint">Pick a note from the tree, or press Ctrl+K.</p>
        )}
      </main>
      {composing && (
        <MessageSheet
          context={listOf(path) ?? path}
          send={(body) => postJson("/api/message", { body })}
          onClose={() => setComposing(false)}
          onSent={() => {
            setComposing(false);
            setSentNote(true);
            setTimeout(() => setSentNote(false), 3000);
          }}
        />
      )}
      {mobile && <TabBar active={tabOf(path)} onPick={(t) => open(pageForTab(tabMem, t))} />}
      {quick && <QuickOpen files={files} onOpen={open} onClose={() => setQuick(false)} />}
    </div>
  );
}
