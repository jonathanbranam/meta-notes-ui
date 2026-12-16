---
id: mu-dzec
title: "iPhone alerts show as off again: find why, and fix the false 'off' path"
kind: bug
created: 2026-12-16
created_by: external:orchestrator
repos: [meta-notes-ui]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2026-12-16T22:42:23Z
---

## The ask

The human's iPhone showed alerts for notes as off again on 2026-12-16; they re-enabled them at about 5:25 PM ET. Their words, via aide (m-0476): "Weird. Alerts were off for notes again. Reenabled." Find why it happens and fix it. Same symptom as 2026-12-03 (mu-x5th), but no phone upgrade is known this time.

## What is known (checked 2026-12-16 on vesta)

- `<notes>/.meta-notes-cache/ui/push/subscriptions.json` holds two iPhone subscriptions: one created 2026-12-04 UTC (the evening of 12-03 ET) and one created 2026-12-16, plus the Mac one from 2026-10-13.
- So the server did not drop the older one: it deletes on a 404/410 from Apple, or on "Alerts off", and neither happened to it.
- Whether pushes to it still arrived before the re-enable is unknown. `server/scheduler.ts` ignores the result of `sendPush`, and nothing logs a send's status.
- The mu-x5th notice (v0.33.1) is deployed. It shows only when the app is open.

## Suspected, not proven

1. **False "off".** In `client/src/push.ts`, `syncPush()` gets the subscription, then posts it to the server inside the same `try`. If that post throws (no network yet when the app opens, server restarting), the catch sets `subscribed = false`, though the subscription exists. The app then says alerts are off. Tapping enable unsubscribes the good one and makes a new one, which leaves exactly the two records seen here.
2. **iOS really dropped it** on the phone. `pushsubscriptionchange` in `client/public/sw.js` should heal that, but it does not check that the post succeeded.

## Do

- Make `syncPush()` report whether the device has a subscription, whatever happens to the post. A failed post must not read as "off".
- When `enablePush()` replaces a subscription, remove the old endpoint from the server too, so dead records don't pile up.
- Log one line per send that is not a 2xx, and per removal: device label, push host, status. Never log the full endpoint or keys. This tells the two causes apart if it happens again.

## Acceptance

- With an existing subscription and a failing `POST /api/push/subscribe`, the app shows alerts as on and shows no notice (a scenario in `design/specs/push.md`).
- Re-enabling on a device leaves one record for it on the server.
- A rejected send leaves a log line with no endpoint path or keys in it.
- `npm run check` is green.

Model: Sonnet. Out of scope: warning the human on another device or channel when a device stops being subscribed. That is a separate choice for the human, raised with aide.
