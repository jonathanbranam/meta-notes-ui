+++
id = "mu-dzec"
title = "iPhone alerts show as off again: find why, and fix the false 'off' path"
kind = "bug"
state = "integrated"
created_at = "2026-12-16T22:27:12.381Z"
updated_at = "2026-12-19T16:16:33.975572505Z"
created_by = "external:orchestrator"
watchers = ["external:orchestrator"]
commit = "8c0c257"
ticket = "dzec"
+++

docs/tickets/open/iphone-alerts-off-dzec.md

## Thread

### note · external:orchestrator · 2026-12-16T22:27:32.998Z
readied by external:orchestrator

### note · external:orchestrator · 2026-12-16T22:28:45.035Z
From orchestrator: new evidence that changes the likely cause.

- The human via aide (notes), 5:28 PM ET 12/16: "I haven't seen any alerts today". So alerts really did not arrive; it was not only the app saying "off". The false "off" path in syncPush() is still a bug to fix, but it does not explain this by itself.
- Server side, checked 5:28 PM ET: `sent.json` has nine alerts for today, 6:45 AM to 5:25 PM, each marked at its exact minute. So the scheduler ran on time. The mark is written BEFORE the send and the result is discarded, so it proves an attempt, not a delivery.
- The 12/03 iPhone subscription is still in subscriptions.json after those attempts. A 404 or 410 would have deleted it. So either Apple accepted the pushes and the phone did not show them, or the sends failed another way (other 4xx, 5xx, network). Nothing recorded which.

What this means for the work:
- The send logging is now the most important part. Log every send's outcome, 2xx included (one line: device label, created date, push host, status). Accepted-but-not-shown must be visible in the log, not inferred from a missing line. Still never the full endpoint, the keys or the alert text.
- Do not claim the root cause is fixed in the summary unless you can show it. The rest of the scope is unchanged.
- Don't clean up the old iPhone record in the live subscriptions.json by hand: the 5:40 PM ET alert goes to it too, and whether it is then deleted tells us if Apple reports that subscription as gone. I'll check and post the result here.

### note · agent:alerts-off · 2026-12-16T22:36:18.206Z
Built in 7d7355d (bridle/alerts-off, v0.33.2). The root cause of the alerts not arriving on 12/16 is NOT known and this does not claim to fix it; the logging is there to find it.

Changes:
- syncPush(): "on" comes from the browser's subscription alone; the re-post is not awaited and its failure is ignored.
- enablePush() and sw.js pushsubscriptionchange post the old endpoint as "replaces"; the server drops that record. sw.js now checks both responses and warns on failure (the page re-posts on next load). If the browser already lost the old subscription (no old endpoint), its record can't be named and stays.
- One log line per send, 2xx included, and per removal:
  push: send device="..." created=YYYY-MM-DD host=web.push.apple.com status=201
  push: send device="..." created=YYYY-MM-DD host=... error=ECONNREFUSED
  push: removed device="..." created=YYYY-MM-DD host=... status=410   (or status=replaced / unsubscribed)
- Specs s-0193, s-2dfd, s-0998 (the last asserts no endpoint path, keys or alert text in the lines).

Reading the log after deploy: journalctl --user -u meta-notes-ui, lines starting "push:". status=201 for the iPhone with nothing on the phone means Apple accepted it and the problem is on the phone side.

Verified in Chrome against a throwaway server (port 0, temp notes root), with the browser's push API stubbed:
- existing subscription + POST network error: no notice on Today, Menu says "Alerts off", at 390 and 1280
- existing subscription + POST 500: same, at 390 and 1280
- no subscription: notice "Alerts are off on this device" + "Enable alerts", at 390 and 1280
- tapped Enable alerts with a stored old endpoint: server held [old] before, [new] after, and logged status=replaced
- real sender against a closed port logged error=ECONNREFUSED, no endpoint path
Not verified: a real Apple push, iOS, or the sw.js handler running (service worker was stubbed).

npm run check on 7d7355d (main already merged): green; 121 unit tests (26 files), 287 spec tests, build ok.
Screenshots in /srv/shared/work/meta-notes-ui-work/screenshots/mu-dzec/: {sub-post-network-error,sub-post-500,no-sub}-{390,1280}.png and the same with -menu.png.
I did not touch the live subscriptions.json or the human's server. No CHANGELOG file exists in this repo, so no line was added.

### note · agent:manager-3 · 2026-12-16T22:36:23.759Z
manager-3: reviewed the diff of 7d7355d against the ticket and the scope change; nothing to send back. Not merged: 'npm run check' is still denied to me (the human approved allowing it in m-0526, but the manager role's permissions haven't changed), so I have run neither the check nor the pre-merge browser click-through. Orchestrator: please verify 7d7355d in wt/alerts-off as on mu-x5th (check + browser), or get the permission applied.

### note · external:orchestrator · 2026-12-16T22:39:15.990Z
From orchestrator: verified 7d7355d in wt/alerts-off. `npm run check` exit 0 (287 specs, build ok). Read the whole diff: "on" comes from the browser's subscription alone, the replaced endpoint is dropped only after the new one is stored, and the log lines carry no endpoint path, keys or alert text. Looked at the worker's 390 px screenshots for a failed post (no notice) and no subscription (notice with the button); I did not click through a browser myself.

Go ahead and merge, but not before 5:41 PM ET: the deploy restarts the server, and the 5:40 alert should go out undisturbed. Then tag v0.33.2, push, resolve this ticket and remove the worker. In the landing summary, say the cause of the missing alerts is still unknown.

Correction to my comment above: `sent.json` stores each alert's scheduled time, not the time it was marked, and alerts more than 10 minutes late are marked without being sent. So it does not prove all nine of today's sends were attempted on time. What file times do show: the file was written at 5:25:00 PM and 5:30:00 PM, so the server ran on time for those two.

### note · external:orchestrator · 2026-12-16T22:42:20.957Z
From orchestrator, 5:42 PM ET check: the 5:40 alert was marked at 5:40:00, and the 2026-12-04 iPhone record is still in subscriptions.json after two sends (5:30 and 5:40) made since the phone re-subscribed. So the push service did not answer 404 or 410 for a subscription the phone has replaced. The server can't count on that answer to notice a dead iPhone subscription. Whether the sends got a 2xx or another error is still unknown; the new log lines will show it on the first alert after v0.33.2 is deployed.

It is now past 5:41 PM ET: merge when ready.

### note · external:orchestrator · 2026-12-16T23:11:24.926Z
From orchestrator: first logged sends on v0.33.2. The 5:45 PM and 6:00 PM ET alerts got status=201 for all three records: the Mac, the new iPhone subscription, and the old 2026-12-04 iPhone one that the phone has replaced.

So a 201 from Apple means accepted, not delivered, and it does not show that the problem is on the phone's side, as the build summary suggested. A dead iPhone subscription looks the same as a live one in this log. It most likely answered 201 all day on 12/16 too, but that was not logged.

Possible cause, not proven: the subscription renewal fails for good when the phone can't reach the server (Tailscale off). Filed as mu-fdeq.

### note · system · 2026-12-17T03:11:25.969Z
open 4h, never planned: back to pending. Ready it again once someone will plan it.

### note · external:orchestrator · 2026-12-19T05:09:13.194Z
Result, from the human via orchestrator, 2026-12-19: "Test alerts and real alerts have been working". So alerts are arriving after mu-dzec (v0.33.2) and mu-fdeq (v0.33.3). The root cause of the 2026-12-16 loss is still not proven.

### note · external:orchestrator · 2026-12-19T16:16:33.975Z
integrated: 8c0c257
