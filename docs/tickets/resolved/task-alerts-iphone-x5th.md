---
id: mu-x5th
title: Warn when this device gets no phone alerts
kind: fix
created: 2026-12-04
created_by: external:orchestrator
repos: [meta-notes-ui]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2026-12-04T01:23:16Z
---

## The ask

Show a clear notice in the UI when the device you're using has no push subscription, so a dropped subscription doesn't silently stop alerts.

Why: the human's iPhone lost its subscription in a phone upgrade (or iOS dropped it), and nothing said so. For weeks every alert went only to the Mac, and the human thought the app had stopped reminding them. Found 2026-12-03 from `<notes>/.meta-notes-cache/ui/push/subscriptions.json` on vesta: only a Mac subscription from 2026-10-13, and an iPhone one created at 7:37 PM ET that evening, when the human re-enabled notifications. Afterwards task and time-block alerts both reached the phone and watch. The human, via aide (2026-12-03, ~8:12 PM ET): "file only the small meta-notes-ui fix (warn in the UI when this device has no push subscription)".

Where: `client/src/push.ts` already knows (`isPushSubscribed()`, set on load by re-posting the subscription). Today/Menu (`client/src/TodayView.tsx`, `client/src/Menu.tsx`) can show a short notice with the existing "Enable alerts" action when it is false. That covers both a never-subscribed device and one whose subscription went away (permission off, new phone).

## Acceptance
- On a device with no push subscription, the Today view shows a short notice ("Alerts are off on this device" or similar) with a button that subscribes. The notice goes away once subscribed.
- A subscribed device shows nothing new.
- A spec scenario in `design/specs/push.md`, and the 390/1280 screenshots the project uses.

Model: Haiku or Sonnet (small UI change). Out of scope: server-side checks or warnings to other devices (not needed; the device you're using is the one that can fix it), and push delivery logging (task alerts were confirmed working).
