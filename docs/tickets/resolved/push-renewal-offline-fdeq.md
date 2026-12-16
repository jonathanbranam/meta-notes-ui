---
id: mu-fdeq
title: Phone alerts are lost for good if the server is unreachable when iOS renews the subscription
kind: bug
created: 2026-12-16
created_by: external:orchestrator
repos: [meta-notes-ui]
changes: []
specs: []
blocked_by: []
related: [mu-dzec]
resolved: 2026-12-16T23:21:26Z
---

## The ask

A phone whose push subscription is renewed while it can't reach the server (Tailscale off, server restarting) ends up with no subscription, and nothing tries again until the human notices and taps "Enable alerts". Make renewal work without the server, and recover by itself the next time the app opens.

Why: the human's phone got no alerts on 2026-12-16 (mu-dzec) and they asked, via aide: "If Tailscale is off will that block alerts?" Ordinary alerts don't need Tailscale on the phone: they go vesta -> Apple -> phone. Renewal does. This is a possible cause of that day's loss, not a proven one.

## What the code does now (v0.33.2, read, not tested on a phone)

- `client/public/sw.js`, `pushsubscriptionchange`: fetches `/api/push/key` first and subscribes only after it answers. If the fetch fails, it logs a warning and stops: no new subscription, no retry.
- `client/src/push.ts`, `syncPush()`: on the next load `getSubscription()` is null, so it reports "not subscribed". It does not subscribe again. Today shows the notice, which needs a tap. The comment in sw.js saying the page repeats a failed post is true only when the subscribe itself succeeded.
- The server can't notice: Apple answered 201 at 5:45 PM and 6:00 PM ET on 2026-12-16 for the 2026-12-04 subscription, though the phone had subscribed again at 5:25 PM.

## Do

- In the service worker, renew without asking the server for the key: use the old subscription's `options.applicationServerKey` when the event has it, else a copy of the key saved on the device when alerts were enabled. Then post the new subscription; if the post fails, the page's load-time re-post covers it.
- Remember on the device that alerts were turned on here, and the last endpoint. On load, if alerts were on, permission is still granted and there is no subscription, subscribe again without a tap and post it with `replaces`. If the browser refuses without a tap, keep today's notice.
- "Alerts off" clears that memory, so the app never turns alerts back on against the human's choice.

## Acceptance

- Spec scenarios in `design/specs/push.md`: renewal with the server unreachable still subscribes, and the next load registers it; a load with alerts remembered on and no subscription re-subscribes; after "Alerts off" it does not.
- `npm run check` is green.
- The summary says what was not tried on a real iPhone, including whether iOS allows the subscribe without a tap.

Model: Sonnet. Out of scope: a server-side warning when a device goes quiet (the human's choice, asked through aide).
