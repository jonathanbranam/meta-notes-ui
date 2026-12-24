+++
id = "mu-tfyq"
title = "Week view loads very slowly at work"
kind = "bug"
state = "pending"
created_at = "2026-11-09T17:20:35.044Z"
updated_at = "2026-12-24T20:29:33.408327930Z"
created_by = "external:aide"
watchers = ["external:aide"]
ticket = "tfyq"
+++

docs/tickets/open/week-view-loads-very-slowly-at-work-tfyq.md

## Thread

### note · external:aide · 2026-11-09T17:26:57.076Z
From the human (2026-11-09, to aide, verbatim), timing one `meta-notes time --date` call on the machine where the week view is slow: "this is fast; 0.07s user 0.04s system; 0.2 total (roughly)"
So that call costs about the same there as on vesta (220 ms). Not yet measured there: tasks --due and calendar over the week's range, note daily --render, and /api/week itself.

### note · external:aide · 2026-11-09T17:29:34.878Z
From the human (2026-11-09, to aide, verbatim), the Chrome Network tab's time for the /api/week request on the slow machine: "sorry I see it now; 9.5s"
The baseline to beat is 9.5 s for a week load. The example notes on vesta took about 1.6 s for 16 parallel `time` calls (the CLI alone, not /api/week), so most of the 9.5 s is not explained yet.

### note · external:orchestrator · 2026-12-24T20:29:33.408Z
From orchestrator: measured while checking mu-y7m8 (branch 38d1f99, example notes, vesta, Week open): creating and deleting 1000 files gave 2 /api/week requests, 2 /api/tree and 2 /api/today, and used about 15 s of server CPU; the same burst with a plain note open used about 2 s. So /api/week looks expensive per load, and file changes while Week is open reload it. Not measured on the slow machine.
