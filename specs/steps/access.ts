import { mkdir, mkdtemp, readFile, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, expect, vi } from "vitest";
import type { Steps } from "vitest-bridle";
import { createApp } from "../../server/app.js";
import { makeFixtureRoot } from "../../server/fixture.js";
import { startServer, UsageError, type RunningServer } from "../../server/start.js";
import { createLogin, loginFile } from "../../server/login.js";
import { loadToken } from "../../server/token.js";
import { COOKIE } from "../../server/app.js";

const TOKEN = "s3cret-token";

const started: RunningServer[] = [];
afterAll(() => started.forEach((s) => s.close()));

/** A client build directory with a secret file next to it (outside it). */
async function makeClientDir(): Promise<string> {
  const base = await mkdtemp(path.join(tmpdir(), "mnui-client-"));
  const dir = path.join(base, "client");
  await mkdir(dir);
  await writeFile(path.join(dir, "index.html"), "<html>client</html>");
  await writeFile(path.join(base, "outside.txt"), "secret outside the client");
  return dir;
}

async function appFor(world: Record<string, any>) {
  if (!world.app) {
    const { root } = await makeFixtureRoot();
    world.root = root;
    world.app = createApp({
      failDelayMs: 0,
      root,
      token: TOKEN,
      version: "0.0.0",
      clientDir: await makeClientDir(),
      subscribe: () => () => {},
    });
  }
  return world.app as ReturnType<typeof createApp>;
}

async function get(world: Record<string, any>, url: string, token?: string) {
  const app = await appFor(world);
  const headers: Record<string, string> = token ? { authorization: `Bearer ${token}` } : {};
  world.res = await app.request(url, { headers });
}

const ENV_TASK = "- [ ] KEY=abc #home 📅 2026-01-01\n";

/** A fixture root with env files, one of them a note and one reached through symlinks, and its app. */
async function envRoot(w: Record<string, any>) {
  await appFor(w);
  const files = [".env", ".env.local", "area/.env", "area/.ENV", ".env.d/key.txt", "area/.env.md"];
  for (const rel of files) {
    await mkdir(path.dirname(path.join(w.root, rel)), { recursive: true });
    await writeFile(path.join(w.root, rel), ENV_TASK);
  }
  await symlink(".env", path.join(w.root, "env-link.txt"));
  await symlink("../.env", path.join(w.root, "area/linked.md"));
}

const post = (w: Record<string, any>, url: string, body: unknown) =>
  w.app.request(url, { method: "POST", headers: { authorization: `Bearer ${TOKEN}`, "content-type": "application/json" }, body: JSON.stringify(body) });

export function accessSteps(steps: Steps) {
  steps.when(/^a client asks for the file "([^"]+)" in a root holding env files$/, async (w, p) => {
    await envRoot(w);
    await get(w, `/api/file?path=${encodeURIComponent(p)}`, TOKEN);
  });
  steps.when(/^a client lists a root holding env files$/, async (w) => {
    await envRoot(w);
    await get(w, "/api/tree", TOKEN);
  });
  steps.then(/^no listed path holds "\.env"$/, async (w) => {
    const text = await w.res.text();
    expect(text).toContain("root.md");
    expect(text.toLowerCase()).not.toContain(".env");
    expect(text).not.toContain("linked");
  });
  steps.when(/^a client reads, edits and creates the note "([^"]+)" in a root holding env files$/, async (w, p) => {
    await envRoot(w);
    const app = w.app as ReturnType<typeof createApp>;
    w.statuses = [
      (await app.request(`/api/note?path=${encodeURIComponent(p)}`, { headers: { authorization: `Bearer ${TOKEN}` } })).status,
      (await post(w, "/api/write", { path: p, from: 1, to: 1, expect: ENV_TASK.trim(), text: "x" })).status,
      (await post(w, "/api/task", { path: p, line: 1, expect: ENV_TASK.trim(), status: "x" })).status,
      (await post(w, "/api/new", { path: "area/.env.new.md" })).status,
    ];
    w.file = path.join(w.root, p);
  });
  steps.then(/^each is refused and the file is unchanged$/, async (w) => {
    expect(w.statuses).toEqual([403, 400, 400, 400]);
    expect(await readFile(w.file, "utf8")).toBe(ENV_TASK);
  });
  steps.when(/^a client asks for tagged and dated tasks in a root whose env files hold tasks$/, async (w) => {
    await envRoot(w);
    await writeFile(path.join(w.root, ".meta-notes"), "");
    w.bodies = [];
    for (const url of ["/api/tasks?tag=home", "/api/tasks/due", "/api/today"]) {
      await get(w, url, TOKEN);
      expect(w.res.status).toBe(200);
      w.bodies.push(await w.res.json());
    }
  });
  steps.then(/^none of the tasks come from an env file$/, (w) => {
    const [tagged, due, today] = w.bodies.map((b: { tasks: { file: string }[] }) => b.tasks.map((t) => t.file));
    expect(tagged).toEqual([]);
    // The fixture's own task stays.
    for (const files of [due, today]) expect(files).toEqual(["plan/daily/26-Q4/2026-10-04 Sun.md"]);
  });

  steps.when(/^a client requests "([^"]+)" without a token$/, (w, url) => get(w, url));
  steps.when(/^a client requests "([^"]+)" with the token "([^"]+)"$/, (w, url, t) => get(w, url, t));
  steps.when(/^a client requests "([^"]+)" with the right token$/, (w, url) => get(w, url, TOKEN));
  steps.when(/^a client requests "([^"]+)" with the token cookie "([^"]+)"$/, async (w, url, t) => {
    const app = await appFor(w);
    w.res = await app.request(url, { headers: { cookie: `${COOKIE}=${t}` } });
  });
  steps.when(/^a client requests the note "([^"]+)" with the right token$/, (w, p) =>
    get(w, `/api/note?path=${encodeURIComponent(p)}`, TOKEN),
  );
  steps.when(/^a client requests the file "([^"]+)" with the right token$/, (w, p) =>
    get(w, `/api/file?path=${encodeURIComponent(p)}`, TOKEN),
  );
  steps.when(/^a client requests the file "([^"]+)" without a token$/, (w, p) =>
    get(w, `/api/file?path=${encodeURIComponent(p)}`),
  );
  steps.then(/^the file content type is "([^"]+)"$/, (w, t) => expect(w.res.headers.get("content-type")).toBe(t));
  steps.then(/^the file is sandboxed and not sniffable$/, (w) => {
    expect(w.res.headers.get("content-security-policy")).toMatch(/^sandbox/);
    expect(w.res.headers.get("x-content-type-options")).toBe("nosniff");
  });
  steps.then(/^the file body is "([^"]*)"$/, async (w, text) => expect(await w.res.text()).toBe(text));
  steps.then(/^the file is not served$/, (w) => expect(w.res.status).toBeGreaterThanOrEqual(400));
  steps.when(/^a client visits "([^"]+)"$/, async (w, url) => {
    const app = await appFor(w);
    w.res = await app.request(url);
  });
  steps.then(/^the response redirects to "([^"]+)"$/, (w, loc) => {
    expect([302, 303]).toContain(w.res.status);
    expect(w.res.headers.get("location")).toBe(loc);
  });
  steps.then(/^it sets an httpOnly cookie$/, (w) => {
    const cookie = w.res.headers.get("set-cookie") ?? "";
    expect(cookie).toContain("HttpOnly");
    w.cookie = cookie.split(";")[0];
  });
  steps.then(/^it sets a SameSite=Lax token cookie$/, (w) => {
    const cookie = w.res.headers.get("set-cookie") ?? "";
    expect(cookie).toMatch(new RegExp(`^${COOKIE}=${TOKEN};`));
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
  });
  steps.then(/^it does not touch the token cookie$/, (w) => {
    expect(w.res.headers.get("set-cookie") ?? "").not.toContain(COOKIE);
  });
  steps.then(/^it clears the token cookie$/, (w) => {
    const cookie = w.res.headers.get("set-cookie") ?? "";
    expect(cookie).toMatch(new RegExp(`^${COOKIE}=;`));
    expect(cookie).toContain("Max-Age=0");
  });
  steps.then(/^it sets no cookie$/, (w) => {
    expect(w.res.headers.get("set-cookie") ?? "").not.toMatch(/mn_ui_token=[^;]/);
  });
  steps.then(/^a request carrying only that cookie gets status (\d+)$/, async (w, n) => {
    const res = await w.app.request("/api/version", { headers: { cookie: w.cookie } });
    expect(res.status).toBe(Number(n));
  });
  steps.when(/^the server loads a token from a missing token file$/, async (w) => {
    w.tokenFile = path.join(await mkdtemp(path.join(tmpdir(), "mn-ui-token-")), "ui", "token");
    w.token = await loadToken(w.tokenFile);
  });
  steps.then(/^the file holds a random token, mode 0600$/, async (w) => {
    expect((await readFile(w.tokenFile, "utf8")).trim()).toBe(w.token);
    expect(w.token.length).toBeGreaterThanOrEqual(24);
    expect((await stat(w.tokenFile)).mode & 0o777).toBe(0o600);
  });
  steps.then(/^loading again returns the same token$/, async (w) => {
    expect(await loadToken(w.tokenFile)).toBe(w.token);
  });
  steps.given(/^a login "([^"]+)" with password "([^"]+)"$/, async (w, user, pass) => {
    await appFor(w);
    await createLogin(w.root, user, pass);
  });
  steps.when(/^a client logs in as "([^"]+)" with password "([^"]+)"$/, async (w, user, pass) => {
    const app = await appFor(w);
    w.res = await app.request("/login", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ username: user, password: pass }),
    });
    const m = /mn_ui_session=([^;]+)/.exec(w.res.headers.get("set-cookie") ?? "");
    if (m) w.session = `mn_ui_session=${m[1]}`;
  });
  steps.when(/^a client logs in over HTTPS as "([^"]+)" with password "([^"]+)"$/, async (w, user, pass) => {
    const app = await appFor(w);
    const res = await app.request("/login", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", "x-forwarded-proto": "https" },
      body: new URLSearchParams({ username: user, password: pass }),
    });
    w.loginCookie = res.headers.get("set-cookie") ?? "";
    w.session = w.loginCookie.split(";")[0];
    w.at = Date.now();
  });
  steps.when(/^the session is used (\d+) minutes? later$/, async (w, n) => {
    w.at += Number(n) * 60_000;
    const clock = vi.spyOn(Date, "now").mockReturnValue(w.at);
    try {
      w.res = await w.app.request("/api/version", { headers: { cookie: w.session, "x-forwarded-proto": "https" } });
    } finally {
      clock.mockRestore();
    }
    expect(w.res.status).toBe(200);
  });
  steps.then(/^it renews the session cookie with the same flags and Max-Age$/, (w) => {
    expect(w.loginCookie).toContain("Max-Age=2592000");
    expect(w.loginCookie).toContain("Secure");
    expect(w.res.headers.get("set-cookie")).toBe(w.loginCookie);
  });
  steps.when(/^the login file is overwritten with "([^"]+)"$/, async (w, text) => {
    await writeFile(loginFile(w.root), text);
    w.log = vi.spyOn(console, "error").mockImplementation(() => {});
  });
  steps.then(/^the response and the log name create-login and do not hold "([^"]+)"$/, async (w, junk) => {
    for (const text of [await w.res.text(), w.log.mock.calls.flat().join(" ")]) {
      expect(text).toContain("create-login");
      expect(text).not.toContain(junk);
    }
    w.log.mockRestore();
  });
  steps.then(/^the session cookie is HttpOnly and SameSite=Lax$/, (w) => {
    const cookie = w.res.headers.get("set-cookie") ?? "";
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
  });
  steps.then(/^it sets no session cookie$/, (w) => {
    expect(w.res.headers.get("set-cookie") ?? "").not.toContain("mn_ui_session=");
  });
  steps.then(/^a request carrying only that session gets status (\d+)$/, async (w, n) => {
    const res = await w.app.request("/api/version", { headers: { cookie: w.session } });
    expect(res.status).toBe(Number(n));
  });
  steps.when(/^the client logs out$/, async (w) => {
    w.res = await w.app.request("/logout", { method: "POST", headers: { cookie: w.session } });
  });
  steps.when(/^the login is set again as "([^"]+)" with password "([^"]+)"$/, (w, user, pass) =>
    createLogin(w.root, user, pass),
  );
  steps.then(/^the login file is mode 0600 and does not contain "([^"]+)"$/, async (w, pass) => {
    const file = loginFile(w.root);
    expect((await stat(file)).mode & 0o777).toBe(0o600);
    expect(await readFile(file, "utf8")).not.toContain(pass);
  });
  steps.then(/^the response status is (\d+)$/, (w, n) => expect(w.res.status).toBe(Number(n)));
  steps.then(/^the note is served$/, (w) => expect(w.res.status).toBe(200));
  steps.then(/^the note is not served$/, async (w) => {
    expect(w.res.status).toBeGreaterThanOrEqual(400);
    expect(await w.res.text()).not.toContain("secret");
  });

  steps.when(/^a client requests the client file "([^"]+)" without a token$/, (w, url) => get(w, url));
  steps.when(/^a client requests the client file "([^"]+)" with the right token$/, (w, url) => get(w, url, TOKEN));
  steps.then(/^the client file is served$/, async (w) => {
    expect(w.res.status).toBe(200);
    expect(await w.res.text()).toBe("<html>client</html>");
  });
  steps.then(/^no file outside the client directory is served$/, async (w) => {
    expect(await w.res.text()).not.toContain("secret");
  });

  async function start(w: Record<string, any>, extra: string[]) {
    const { root } = await makeFixtureRoot();
    w.root = root;
    const tokenFile = path.join(root, ".meta-notes-cache", "ui", "token");
    try {
      w.running = await startServer(["--root", root, "--token-file", tokenFile, ...extra]);
      started.push(w.running);
    } catch (err) {
      w.error = err;
    }
  }
  const infoOf = async (w: Record<string, any>) => JSON.parse(await readFile(w.running.infoFile, "utf8"));

  steps.when(/^the server is started without a token file$/, async (w) => {
    try {
      await startServer(["--root", (await makeFixtureRoot()).root]);
    } catch (err) {
      w.error = err;
    }
  });
  steps.then(/^it fails with a usage error, which the entry point prints before exiting with status 2$/, (w) => {
    expect(w.error).toBeInstanceOf(UsageError);
    expect(w.error.message).toMatch(/^usage: .*--root.*--token-file/);
  });
  steps.when(/^the server is started on a notes root with port 0$/, (w) => start(w, ["--port", "0"]));
  steps.then(/^the info file holds the pid, host, the chosen port, the url and the version$/, async (w) => {
    const info = await infoOf(w);
    expect(w.error).toBeUndefined();
    expect(info.pid).toBe(process.pid);
    expect(info.host).toBe("127.0.0.1");
    expect(info.port).toBeGreaterThan(0);
    expect(info.url).toBe(`http://127.0.0.1:${info.port}`);
    expect(info.version).toMatch(/^\d+\.\d+\.\d+/);
  });
  steps.when(/^the running server is stopped, as SIGINT and SIGTERM do$/, async (w) => {
    await start(w, []);
    expect((await stat(w.running.infoFile)).isFile()).toBe(true);
    w.running.close();
  });
  steps.then(/^the info file is gone$/, async (w) => {
    await expect(stat(w.running.infoFile)).rejects.toThrow();
  });
  steps.when(/^the server is started without a host$/, (w) => start(w, []));
  steps.when(/^the server is started with host "([^"]+)"$/, (w, host) => start(w, ["--host", host]));
  steps.then(/^it listens on 127\.0\.0\.1 and the info file host is "([^"]+)"$/, async (w, host) => {
    expect(w.error).toBeUndefined();
    const info = await infoOf(w);
    expect(info.host).toBe(host);
    const res = await fetch(`http://127.0.0.1:${info.port}/api/version`);
    expect(res.status).toBe(401);
  });
  steps.then(/^it listens on that address and the info file url starts with "([^"]+)"$/, async (w, prefix) => {
    expect(w.error).toBeUndefined();
    const info = await infoOf(w);
    expect(info.url.startsWith(prefix)).toBe(true);
    expect((await fetch(`${info.url}/api/version`)).status).toBe(401);
  });
}
