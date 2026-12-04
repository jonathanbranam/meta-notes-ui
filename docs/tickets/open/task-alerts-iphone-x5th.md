---
id: mu-x5th
title: Task alerts never reach the iPhone while time-block alerts do
kind: bug
created: 2026-12-04
created_by: external:orchestrator
repos: [meta-notes-ui]
changes: []
specs: []
blocked_by: []
related: []
---

## The ask

On the human's iPhone (iOS 18.7, home-screen app, subscribed 2026-12-03 7:37 PM ET), the ⏰ **task** alerts never show, while the **time-block row** alerts show on time on the same subscription (and on the watch). Find out why and fix it, and log the push delivery results so the next failure is visible.

Evidence (orchestrator, from `<notes>/.meta-notes-cache/ui/push/` on vesta, 2026-12-03):
- `sent.json` marks `task:plan/daily/26-Q4/2026-12-03 Thu.md:3:19:40` and `...:3:20:05` as sent at 19:40 and 20:05 ET. Neither arrived (the human, via aide: "I never got the 805 alert").
- `row:19:45` and `row:20:00` were sent the same way and both arrived.
- So the scheduler plans and sends both kinds; the difference is the payload or how the push service or iOS handles it. `server/scheduler.ts` `sendDue` calls `push.sendPush({ title, tag: a.id, url })`.
- Differences worth checking first: the task tag is long and has `/`, spaces and `:` (`task:<file>:<line>:<hh:mm>`); the row tag is short (`row:20:00`). The task title is longer and comes from note text. Confirm the cause with a test rather than assuming.
- Nothing logs delivery: `sendPush` returns `{sent, removed, failed}`, but `sendDue` drops it, and `journalctl --user -u meta-notes-ui` has no entries for that time.

Also seen (smaller): `sent.json` has a second entry `...:4:19:40` for the same test task. The alert id includes the line number, so moving a task to another line before its time can send it twice.

## Acceptance
- One log line per alert send, with the alert id and the result (sent, removed, failed, and the push service's status on failure), visible in the server's journal.
- A ⏰ task alert reaches the iPhone. Check with the human through aide: add a task about 5 minutes ahead.
- Note the cause in docs/design/web-push.md.

Model: Sonnet (the cause is unknown). Out of scope: the not-subscribed warning (a separate ticket).
