// Web Push from the page: subscribe on "Enable alerts", re-post the subscription on load (subscribing again if the
// browser dropped it while alerts were on), unsubscribe on "Alerts off".
// The server sends every alert to a subscribed device, so a subscribed page skips its own system notification.

let subscribed = false;

/** Does this device have a push subscription (then the server shows its alerts, not the page)? */
export const isPushSubscribed = () => subscribed;

const b64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

const toB64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/**
 * Kept on this device while alerts are on here: the server's key and the last endpoint the server was told. In the
 * Cache API because sw.js reads it too (same name and URL there) and a service worker has no localStorage.
 */
interface Memory {
  key: string;
  endpoint?: string;
}
const MEMORY_CACHE = "meta-notes-push";
const MEMORY_URL = "/push-memory";

async function recall(): Promise<Memory | null> {
  try {
    return (await (await (await caches.open(MEMORY_CACHE)).match(MEMORY_URL))?.json()) ?? null;
  } catch {
    return null;
  }
}

async function remember(m: Memory): Promise<void> {
  try {
    await (await caches.open(MEMORY_CACHE)).put(MEMORY_URL, Response.json(m));
  } catch {
    // no Cache API: alerts work, they just don't come back by themselves
  }
}

async function forget(): Promise<void> {
  try {
    await (await caches.open(MEMORY_CACHE)).delete(MEMORY_URL);
  } catch {
    // no Cache API: nothing was remembered
  }
}

async function registration() {
  return typeof navigator !== "undefined" && "PushManager" in window ? navigator.serviceWorker?.ready : undefined;
}

/** `replaces`: the endpoint this subscription takes over from; the server drops that record in the same request. */
const post = (sub: PushSubscription, replaces?: string) =>
  fetch("/api/push/subscribe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...sub.toJSON(), replaces }) });

/** Post `sub`, replacing the last endpoint the server was told if that is another one, and remember it once it lands. */
async function register(sub: PushSubscription, last?: string): Promise<void> {
  const res = await post(sub, last === sub.endpoint ? undefined : last);
  const m = await recall(); // gone if "Alerts off" was tapped meanwhile
  if (res.ok && m) await remember({ ...m, endpoint: sub.endpoint });
}

/**
 * On load: re-post an existing subscription (a server that lost its file, or missed a renewal, learns it). With none,
 * but alerts remembered on and permission still granted, subscribe again without a tap. Resolves to whether this
 * device is subscribed, which the browser alone decides: the post is not awaited, and its failure is not "off".
 */
export async function syncPush(): Promise<boolean> {
  try {
    const pm = (await registration())?.pushManager;
    let sub = await pm?.getSubscription();
    const m = await recall();
    if (pm && !sub && m && typeof Notification !== "undefined" && Notification.permission === "granted") {
      // A browser that wants a tap for this throws: not subscribed, and Today shows its notice.
      sub = await pm.subscribe({ userVisibleOnly: true, applicationServerKey: b64((await serverKey()) ?? m.key) });
    }
    subscribed = !!sub;
    if (sub) {
      const own = sub.options?.applicationServerKey;
      const key = own ? toB64(own) : ((await serverKey()) ?? m?.key);
      if (key) await remember({ key, endpoint: m?.endpoint });
      void register(sub, m?.endpoint).catch(() => {}); // no network or a restarting server: the next load posts again
    }
  } catch {
    subscribed = false;
  }
  return subscribed;
}

/** The server's public push key: undefined when push is off (a JSON 404) or the answer is not JSON with a key. */
async function serverKey(): Promise<string | undefined> {
  const res = await fetch("/api/push/key").catch(() => null);
  if (!res?.ok || !res.headers.get("content-type")?.includes("application/json")) return undefined;
  const key = (await res.json().catch(() => null))?.key;
  return typeof key === "string" ? key : undefined;
}

/** Does the server have push on (a --push-contact) and does this browser support it? */
export async function pushAvailable(): Promise<boolean> {
  if (!(await registration())) return false;
  return (await serverKey()) !== undefined;
}

/** Subscribe this device; must run from a tap on iOS. Resolves to an error message, or "" on success. */
export async function enablePush(): Promise<string> {
  try {
    const reg = await registration();
    const key = await serverKey();
    if (!key) return "Alerts are off on the server";
    const old = await reg!.pushManager.getSubscription();
    await old?.unsubscribe(); // a changed server key makes subscribe fail loudly; start clean
    const sub = await reg!.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) });
    const last = old?.endpoint ?? (await recall())?.endpoint;
    await remember({ key, endpoint: last }); // before the post: a post that fails is repeated on the next load
    const res = await post(sub, last);
    if (!res.ok) return "The server refused the subscription";
    await remember({ key, endpoint: sub.endpoint });
    subscribed = true;
    return "";
  } catch (e) {
    return `Cannot enable alerts: ${(e as Error).message}`;
  }
}

export async function disablePush(): Promise<void> {
  await forget(); // first: whatever fails below, alerts must not come back by themselves
  const sub = await (await registration())?.pushManager.getSubscription();
  if (sub) {
    await fetch("/api/push/subscribe", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
    await sub.unsubscribe();
  }
  subscribed = false;
}
