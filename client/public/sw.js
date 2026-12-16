// Makes the app installable and shows notifications. It caches nothing but the
// push memory below: every request needs the token cookie and the notes are live.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/#!today";
  e.waitUntil(
    self.clients.matchAll({ type: "window" }).then((all) => (all[0] ? all[0].focus() : self.clients.openWindow(url))),
  );
});

// Web Push: always show something (Safari revokes a subscription that gets a push and shows nothing).
// The tag is the alert id, so two deliveries of one alert are one notification.
self.addEventListener("push", (e) => {
  let d = { title: "meta-notes" };
  try {
    if (e.data) d = e.data.json();
  } catch {
    d = { title: e.data.text() || "meta-notes" };
  }
  e.waitUntil(self.registration.showNotification(d.title, { body: d.body, tag: d.tag, data: { url: d.url } }));
});

// What push.ts remembers while alerts are on here: { key, endpoint } (the last endpoint the server was told).
const MEMORY_CACHE = "meta-notes-push";
const MEMORY_URL = "/push-memory";
const recall = () =>
  caches
    .open(MEMORY_CACHE)
    .then((c) => c.match(MEMORY_URL))
    .then((r) => (r ? r.json() : null))
    .catch(() => null);
const remember = (m) => caches.open(MEMORY_CACHE).then((c) => c.put(MEMORY_URL, Response.json(m)));

// The browser dropped the subscription: make a new one and tell the server. The key comes from the old subscription
// or the device, never the server, so this works with the server unreachable. A post that does not land is repeated,
// with its `replaces`, by the page on its next load (syncPush).
async function renew(e) {
  const m = await recall();
  const b64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  const key = e.oldSubscription?.options?.applicationServerKey || (m && b64(m.key));
  if (!key) throw new Error("no push key on this device");
  const sub = await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const replaces = e.oldSubscription?.endpoint ?? m?.endpoint;
  if (m) await remember({ ...m, endpoint: replaces });
  const r = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...sub.toJSON(), replaces }),
  });
  if (!r.ok) throw new Error(`push subscribe: ${r.status}`);
  const now = await recall();
  if (now) await remember({ ...now, endpoint: sub.endpoint });
}

self.addEventListener("pushsubscriptionchange", (e) => {
  e.waitUntil(renew(e).catch((err) => console.warn("pushsubscriptionchange:", err.message)));
});
