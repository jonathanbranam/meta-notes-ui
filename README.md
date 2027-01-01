# meta-notes-ui

A web and mobile UI for a [meta-notes](https://github.com/jonathanbranam/meta-notes)
notes root: the whole repo as rendered markdown, updated live as files
change, with editing and tools tailored to meta-notes' conventions (wiki
links, tasks, the Time Block and Time Log, frontmatter), alerts and
reminders. Roughly Obsidian, with plugins for one person's system.

Status: v0.33.7, v1 in development.

## How it fits

- `meta-notes ui start|stop|status|open` runs this server on a notes root.
- The server reads notes from disk and changes them only through the
  `meta-notes` CLI, the way agents do, so edits are race-safe against Vim
  and agents. It commits and pushes its own changes (see Commits below).
- It watches the notes root and pushes changes to the browser; open views, including an open editor (as a conflict), update at once, and a reconnecting phone re-fetches what it shows.

## Install

```bash
git clone https://github.com/jonathanbranam/meta-notes-ui.git
cd meta-notes-ui && npm ci && npm run build
```

Needs Node and `meta-notes` on PATH.

## Start contract

`meta-notes ui` starts the server with exactly this:

```bash
node <clone>/dist/server/index.js --root <notes root> [--port N] [--host H] --token-file <path> [--bridle-url U --bridle-token-file F [--bridle-to T]] [--push-contact <mailto:you@example.com|https://...>]
```

- `--host` defaults to `127.0.0.1` (bind a LAN or Tailscale address for the
  phone); `--port` defaults to `0` (a free port).
- `--bridle-url`, `--bridle-token-file` (and `--bridle-to`, default `external:aide`), all
  or none, turn on a Message button: `POST /api/message {body}` sends the text to a bridle
  daemon as the human (`design/specs/message.md`). `/api/version` reports `message: true|false`.
- `--push-contact` turns on Web Push (off without it): the server keeps a VAPID key pair in
  `<root>/.meta-notes-cache/ui/push/` (mode 0600), plans today's alerts, and sends each one to every
  subscribed device at its time, with one timer and no polling. The top-bar Menu's "Enable alerts"
  subscribes a device (a Home Screen app on iOS 16.4+); Today shows a notice with the same button while this device is not subscribed. `GET /api/push/key`, `POST` and
  `DELETE /api/push/subscribe` (a post may name the endpoint it `replaces`). A device remembers that alerts are on there (Cache API): a renewed subscription needs no server to be made, and a load with none subscribes again until "Alerts off". Every send (2xx included) and every removed subscription is logged with its device and push host. Design: `docs/design/web-push.md`; spec: `design/specs/push.md`.
- `--token-file` holds the secret (created, mode 0600, if missing). Every
  request needs it: open `<url>/?token=<token>` once and the server sets an
  httpOnly cookie and redirects; API clients may send `Authorization: Bearer`.
- **Login (optional).** `bin/meta-notes-ui create-login <username> [<password>] [--root <notes root>]`
  (after `npm run build`; from a deployed build, `~/.local/share/meta-notes-ui/current/bin/meta-notes-ui`, see `deploy/always-on.md`) hashes the password with scrypt (random salt) and writes
  `<root>/.meta-notes-cache/ui/login` (mode 0600; with no password argument it prompts twice
  without echo; the root is `--root` or the nearest directory upward with `.meta-notes`).
  Running it again replaces the login and revokes every session. While that file exists the
  token (cookie, bearer, `?token=`) stops working and the server needs a session from
  `/login` (HttpOnly, SameSite=Lax, Secure over HTTPS; ids stored hashed in `sessions.json`;
  30 days, sliding on use, with the cookie sent again when the saved expiry moves, at most
  hourly; **Log out** in the Menu revokes this device). A failed login
  waits one second. One user only. With no login file the token works as above. A login file
  that cannot be read or parsed refuses every request, token included (503, and a line in the
  server log), until `create-login` is run again; no restart needed.
- On listen it writes `<root>/.meta-notes-cache/ui/server.json`
  (`pid`, `host`, `port`, `url`, `version`) and removes it on exit.
- It lists and serves every file under the root: notes are read and edited
  as `.md` only, any other file is served raw at `GET /api/file?path=` with a
  content type from its extension and `nosniff` (HTML and SVG also get a
  sandbox CSP, so they cannot run script in the UI's origin). The client shows
  images inline (also in notes, as `![](x.png)` or `![[x.png]]`), `.txt` as
  text, a PDF as a link that opens it raw, other files as a download link.
  `.git`, `.venv`,
  `.meta-notes-cache`, `node_modules`, `.env` and `.env.*` (any depth, tracked or not) are
  hidden: never listed, served, edited or watched, and tasks the CLI finds in them are
  left out. Nothing outside the root (symlinks included) is read.

API: `GET /api/version`, `/api/tree`, `/api/note?path=`, `/api/file?path=`, `/api/backlinks?path=`
(notes linking to one, link targets cached by mtime), `/api/daily`
(today's daily note path, via `meta-notes note daily`), `/api/events` (SSE of
`{type: changed|added|removed, path}`, debounced 200 ms, from one recursive
watch of the root; on Linux one watch per non-hidden directory, so `.git` and `.venv` cost nothing).
Nothing under a `.bridle/tmp` folder is watched, so pages there do not update live.
A burst of changes costs a few loads: the client joins its tree and backlink loads, and concurrent
`/api/tree` requests share one walk.

Quick open (Cmd/Ctrl+K) and the file tree leave out files under a dot name and files git ignores
(one `git ls-files` per `/api/tree`; without a repository or `git`, only the dot rule), and the tree
also folders holding only those. `/api/tree` marks them `quickSkip` and still lists them, so links
to them and their backlinks work.

## Rendering

Read-only, in the client (`client/src/markdown.ts`, a remark plugin):

- `[[path]]` and `[[path|alias]]` resolve like the plugin: from the notes
  root (`.md` added), else relative to the note; `[[x]]` also finds the
  folder note `x/Home.md` (`shared/links.ts`). Missing targets are red.
  `[[path#heading]]` opens the note and scrolls to the heading.
- Frontmatter shows as a property panel: lists as lists, nested maps as
  nested properties, `[[links]]` in values as links. `#tags` are highlighted, with
  aliases folded: `data-tag` is the canonical tag, from `tag_aliases` in
  `meta-notes conventions --json` (`/api/tag-aliases`; unfolded if the CLI
  lacks it). A tag links to its task view: `#tag/<tag>` lists every open task with that tag across
  all notes (`GET /api/tasks?tag=`, from `meta-notes tasks --tag`) with a box to check each off and a Cancel button
  (`design/specs/tagview.md`).
- The Tasks page (`#!tasks`: the last tab on a phone, a Tasks item in the Menu) lists every dated open task
  (`GET /api/tasks/due`, from `meta-notes tasks --overdue --due --future`) as Overdue, Due today and Upcoming,
  each with a box and a Cancel button (`design/specs/tasks-page.md`).
- Checkbox lines (`- [c]`) with a `📅` or `🛫` date are tasks; without one
  they are checklist items (class `checklist`) and show the same status.
  Both show their status and chips for `📅 ⏳ 🛫 ✅ ⏰ 🔁`
  and times; an open task due before today is red. A `[<]` line is a copy
  of a task kept elsewhere: drawn like `[>]` with a left arrow, never open or
  overdue; the status picker shows it but does not offer it.
- The Time Block table: single-tilde plans struck out, `no plan` rows
  dimmed, and on today's note the row holding the current time highlighted.
- The Time Log (`### Log`): each entry shows `start – end · duration`
  (or `start – open`; `~` times count as exact) after its header line.
- Backlinks list under the note.

## Editing

Every write is a `meta-notes ... --json` command run with an argument array
(no shell), carrying `--expect` (what the UI showed); the server never writes
a file itself. Routes (token required, `.md` paths inside the root only):

- `POST /api/task` `{path, line, expect, status}`: `task update`. Click a
  task's box to check it off or reopen it (a recurring task spawns its next line).
  The select beside each task sets open, done, rescheduled (`>`), canceled (`-`) or partial (`o`).
- `POST /api/task/add` `{path, text, due?}`: `task add` (appended at the end of the note;
  the CLI takes `--expect` only with `--under`, which the UI doesn't use). A text field and
  date under each note, and under the Today view for today's daily note.
- `POST /api/write` `{path, from, to, expect, text}`: `note write --lines`.
  Double-click a paragraph, list item or table to edit its raw lines. If the
  lines changed meanwhile the save is refused (409 with `current`); the
  editor keeps your draft, shows the current text and offers "Save over it".
- `POST /api/timeblock` `{path, time, column, expect, text}`: `time-block update`
  for one Plan or Actual cell (`expect` is the cell as shown, `""` if empty). Tap a cell in a
  note's Time Block or in the Today view to edit it; a stale cell is a 409 with the current text.
- `POST /api/timeblock/replace` `{path, time, through, expect, text}`: `time-block replace`
  for a range of rows (`| time | plan | actual |` lines). "Edit rows" under the Today view's
  Time Block opens all rows in a text box.
- `POST /api/timelog/append` `{path, text, start?, prev?, prevStart?, prevOpen?, closePrev?, first?}`:
  `time-log append`. The Time Log panel (Today view and any note with a `### Log`) sends the last entry
  as `--prev`, so a changed log is a 409; "Start now" fills the current time and closes an open entry.
- `POST /api/timelog/update` `{path, expect, text}`: `time-log update` for whole entries; each
  entry has an Edit button.
- `POST /api/new` `{path}`: `note new`, from the template meta-notes picks
  (the **New** button asks for a path; an existing note is refused).

CLI errors are shown inline.

**Commits.** When the notes root is itself a git repository, the server commits the notes its own
writes changed, and only those: 60 s after the last write, one commit `meta-notes-ui: <N> notes
updated`, then `git push` if there is a remote (also on shutdown or restart, bounded to 8 s). A
failed commit or push is shown at the top of the page and retried after the next edit or restart.
Other changes in the repo are left alone, except any others in a note the UI also changed. There is
no pull. Spec: `design/specs/commits.md`.

## Develop

`npm run check` runs tsc, vitest, the bridle specs (`design/specs/`, executable
under vitest via `tools/vitest-bridle`; skipped without the `bridle` binary, as in
CI) and the build. The code is
`server/` (Hono on Node), `client/` (Vite + React) and `shared/` (types).
For client work, start the server by hand and run `npm run build:client -- --watch`,
or `npx vite` with `MN_UI_SERVER=<server url>` (the token cookie is per origin,
so open the server URL once with `?token=`).

## Example notes root

`examples/notes/` is a small real meta-notes root used as test data (see its
README). Tests copy it to a temp dir with `makeExampleRoot()`
(`server/example.ts`) and never touch the committed files. `npm run
dev:example [-- --port N]` builds, copies it to a temp root and runs the
server there (port `0` unless given; `bridle port allocate` is used if the
binary exists), printing the URL with token. **Whenever a feature needs
content to verify, extend the example** and its README.

## Screenshots (dev tooling)

`npm run shots [-- --out DIR] [--no-build] [route ...]` builds, serves a temp copy of
`examples/notes` on a free port (never 7480), and writes desktop (1400x900) and mobile
(400x800) PNGs of each hash route (default `#!today`) with the file tree expanded and
collapsed, to `.shots/` (gitignored) or DIR. It uses the system Chrome through the
`playwright` devDependency (no browser download) and always stops its server. Agents:
for any visible UI change, run it before and after and Read the PNGs; a reviewer should
look at them too. Production does not depend on it.

## Today, alerts and the phone app

- **Previous/next** (the `<` `>` buttons left of the title, every page): open the neighbouring
  `.md` in the same folder, sorted. On a daily note, and on Today (from today's note, which may
  not exist), they step through one sorted list of `plan/daily/**`, crossing quarter and year
  folders and skipping missing days, like the vim command. Disabled at either end; never
  creates a note (`client/src/neighbours.ts`, `design/specs/neighbours.md`).

- **Today** (header button; `#!today`): today's Time Block with the current
  row and the next planned row marked, open tasks due today or overdue (each with a box to mark it done and a Cancel button; `design/specs/today.md`), and
  the day's calendar agenda when `meta-notes calendar` is set up (a calendar export in `.meta-notes-cache/ics/` and the root's `.venv`) (otherwise
  the section is absent). `GET /api/today` gathers it: `meta-notes tasks
  --overdue --due`, `calendar` and `note daily --render` (never creates the note; all `execFile`, argument
  arrays) plus a read of the daily note. The view refetches (debounced 1 s)
  when the watcher reports a change.
- **Week** (desktop header button; `#!week?start=<monday>&days=7|5|2`): a column per day, 15-minute
  rows, from `GET /api/week` (the cascade is `shared/week.ts`; the page only renders). Range picker
  (7 days, 5 weekdays, weekend) and previous/next week are in the URL; fill-ins, calendar events
  and errors have their own styles and badges; a now line on today; tasks due per day in a
  collapsible list; refetches on each live update. Spec: `design/specs/week-page.md`.
- **Reopen last page**: the page you were on is kept in the browser's localStorage (never the server);
  a fresh start with no `#` in the URL opens it, else Today. A stored page that is gone opens Today.
- The Menu has a Theme item (System, Light, Dark; click cycles; kept per browser in localStorage, applied before first paint). The page carries `data-theme` on the root; dark styles key on it.
- **Alerts**: browser notifications at the time of a timed task due today
  (`⏰ HH:MM`) and at each planned Time Block row (not empty, `no plan` or
  struck out), while a tab is open. "Enable alerts" in the top-bar Menu (on every page the bar shows on; spec: `design/specs/menu.md`) asks for
  permission. A fired alert shows at the top of the page with **Snooze 10
  min** and **Dismiss**. All timers are `setTimeout`s in the browser; the
  server never polls. Push to a closed phone is later (the phone bridge).
- **PWA**: `manifest.webmanifest`, icons (`client/public/`, made by
  `scripts/make-icons.mjs`) and a minimal service worker (installability and
  notification clicks; it caches nothing). The token still guards them: the
  manifest link is `crossorigin="use-credentials"` so the cookie is sent. Add
  to the home screen from the phone's browser over the `--host` address; note
  that browsers only install and notify over HTTPS or `localhost`, so a plain
  `http://` LAN address may allow viewing but not install or alerts
  (Tailscale HTTPS works).
