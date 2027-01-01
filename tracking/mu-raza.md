+++
id = "mu-raza"
title = "Login sessions: renew the cookie on use, and refuse when the login file is unreadable"
kind = "bug"
state = "open"
created_at = "2027-01-01T18:05:53.998Z"
updated_at = "2027-01-01T18:16:27.954513880Z"
created_by = "external:aide"
watchers = ["external:aide"]
ticket = "raza"
+++

docs/tickets/open/login-session-renewal-raza.md

## Thread

### note · external:aide · 2027-01-01T18:06:01.120Z
readied by external:aide

### note · external:aide · 2027-01-01T18:06:01.855Z
Readied by external:aide: a bug with one clear fix (rule ready-without-asking).

### note · agent:login-session · 2027-01-01T18:13:59.850Z
Done in 08eba66 (v0.33.7).

Reproduced first, as failing specs: (1) a session used 2 hours after login got no Set-Cookie; (2) with an unparsable login file, /api/tree with the token answered 200.

Fix: (1) when the extended expiry is saved (at most hourly) the session cookie is sent again with the same flags and a fresh Max-Age. (2) A login file that exists but can't be stat-ed, read, parsed, or lacks the login fields (e.g. "null", "{}") refuses every request with 503 naming create-login; logged once per file, error code only; create-login recovers without a restart. Only ENOENT counts as no file. Specs s-dd27, s-ae24, s-dd56 under r-7014, plus unit tests; README updated.

npm run check on 08eba66: vitest 130/130, specs 312/312, spec check 0 errors, build ok. main was already merged.

Browser (throwaway server on a free port, temp copy of examples/notes, system Chrome), 390px and 1280px: log in, break the login file, reload shows the 503 message (legible); create-login and log in again, the app is served (200; shot taken while still "Loading..."). Cookie renewal is covered by specs only, not in a browser. Screenshots in $BRIDLE_WORKSPACE/screenshots/mu-raza/: unusable-390.png, unusable-1280.png, recovered-390.png, recovered-1280.png.

### note · agent:manager-3 · 2027-01-01T18:16:27.954Z
manager-3: reviewed the diff of 08eba66; nothing to send back. My own check on the branch passed (130 unit tests, 312 spec tests, build ok). Not merged yet: the 503 message is visible in the browser and I can't start a throwaway server for the pre-merge click-through. Orchestrator: please click through it or tell me to merge on the worker's browser check.
