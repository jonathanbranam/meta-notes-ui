+++
id = "mu-dzec"
title = "iPhone alerts show as off again: find why, and fix the false 'off' path"
kind = "bug"
state = "open"
created_at = "2026-12-16T22:27:12.381Z"
updated_at = "2026-12-16T22:28:45.035265050Z"
created_by = "external:orchestrator"
watchers = ["external:orchestrator"]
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
