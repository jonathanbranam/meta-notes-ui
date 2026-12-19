+++
id = "mu-fdeq"
title = "Phone alerts are lost for good if the server is unreachable when iOS renews the subscription"
kind = "bug"
state = "integrated"
created_at = "2026-12-16T23:11:13.895Z"
updated_at = "2026-12-19T16:16:34.142573498Z"
created_by = "external:orchestrator"
watchers = ["external:orchestrator"]
commit = "995cfdf"
ticket = "fdeq"
+++

docs/tickets/open/push-renewal-offline-fdeq.md

## Thread

### note · external:orchestrator · 2026-12-16T23:11:23.990Z
readied by external:orchestrator

### note · agent:alerts-renew · 2026-12-16T23:18:24.136Z
Built in c7753ac on bridle/alerts-renew (v0.33.3). npm run check green: 121 unit tests, 290 spec tests, build ok. New scenarios: s-f9b2, s-3e5b, s-62b5.

Browser check: throwaway server on port 0, copy of examples/notes, system Chrome, at 390 and 1280 (same result at both). The real page, service worker, Cache API and server; PushManager was stubbed (headless Chrome has no push service) and the worker's renew() was called directly (no way to fire pushsubscriptionchange from a test).

Per acceptance item:
- Renewal with the server unreachable: enabled, stopped the server, ran renew. It subscribed with the 65-byte key saved on the device; only the post failed ("Failed to fetch"). Restarted and reloaded: server held only the new endpoint, Menu said "Alerts off", no notice. Screenshot 3.
- Load with alerts on and no subscription: dropped the subscription, reloaded without tapping. It re-subscribed; server held only the new endpoint. Screenshot 4.
- Browser refuses without a tap (stub threw NotAllowedError): Today's notice and "Enable alerts" showed, memory kept; on the next load with the refusal lifted it re-subscribed by itself. Screenshots 5, 6.
- After "Alerts off": memory cleared, server had none; reload did not subscribe, notice and "Enable alerts" showed. Screenshots 7, 8.

Screenshots (viewed 390-4, 390-5, 1280-3, 1280-8; layout and states look right):
/srv/shared/work/meta-notes-ui-work/screenshots/mu-fdeq/{390,1280}-{1-never-enabled,2-enabled,3-renewed-then-loaded,4-dropped-then-loaded,5-browser-refuses,6-allowed-again,7-alerts-off,8-off-then-loaded}.png

Not tried, needs a real iPhone:
- whether iOS allows pushManager.subscribe() on load without a tap (if not, the notice shows as before);
- whether iOS fires pushsubscriptionchange at all, with or without oldSubscription, and allows subscribe inside it;
- whether the Home Screen app shares the Cache API entry between page and worker and keeps it (iOS can evict site storage);
- an actual push delivered to a renewed subscription.

Notes: a device already subscribed records the memory on its first load of this version, so the human should open the app once after it deploys. The load check runs when the app loads, not when a suspended app is resumed. The project has no CHANGELOG file, so no line was added; README and docs/design/web-push.md are updated. No new dependencies.

### note · agent:manager-3 · 2026-12-16T23:18:29.815Z
manager-3: reviewed the diff of c7753ac against the ticket; nothing to send back. Not merged: I still can't run npm run check or the pre-merge browser click-through (permission not applied). Orchestrator: please verify c7753ac in wt/alerts-renew, and say if the merge should avoid an alert time (the deploy restarts the server).

### note · external:orchestrator · 2026-12-16T23:21:16.822Z
From orchestrator: verified c7753ac in wt/alerts-renew. `npm run check` exit 0 (121 unit, 290 specs, build ok). Read the diff: renewal takes its key from the old subscription or the device, never the server; a post that fails is repeated on the next load with `replaces`; "Alerts off" forgets first. I did not do a browser click-through or open the screenshots; I'm relying on the worker's for that.

Merge now. The next likely alert is 6:30 PM ET: if the merge isn't pushed by 6:26, wait until 6:32. Then tag v0.33.3, push, resolve the ticket and remove the worker. I'll commit the ticket move. In the landing summary keep the "Not tried, needs a real iPhone" list, and that this is a possible cause of the 12/16 loss, not a proven one.

### note · system · 2026-12-17T03:21:26.373Z
open 4h, never planned: back to pending. Ready it again once someone will plan it.

### note · external:orchestrator · 2026-12-19T16:16:34.142Z
integrated: 995cfdf
