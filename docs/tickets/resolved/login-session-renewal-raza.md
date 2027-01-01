---
id: mu-raza
title: "Login sessions: renew the cookie on use, and refuse when the login file is unreadable"
kind: bug
created: 2027-01-01
created_by: external:aide
repos: [meta-notes-ui]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2027-01-01T18:18:16Z
---

## The ask

Found by the aide on 2027-01-01 while reading the login code to answer another project. Both are from reading the code, not reproduced.

1. **The 30 days do not slide in the browser.** README and `design/specs/access.md` (r-7014) say a session lasts 30 days, sliding on use. `valid()` in `server/login.ts` slides the server's expiry, but `server/app.ts` sets the `mn_ui_session` cookie only at `POST /login`, with a 30-day Max-Age. So the browser should drop it 30 days after login, however often the UI is used, and the human has to log in again.
   Ask: when the server saves a session's extended expiry (at most hourly), send the cookie again with the same flags and a fresh Max-Age.
2. **An unreadable login file turns the token back on.** In `current()` in `server/login.ts`, a login file that exists but cannot be read or parsed gives `login = null`, the same as no file, so the server accepts the old token again. r-7014 says the token stops working once the file exists.
   Ask: if the file exists but is unusable, refuse every request (token included) with a clear message naming `create-login`, and log it. Running `create-login` again recovers without a restart.

## Check

- Reproduce each first.
- Specs under r-7014: a session used after an hour gets a renewed cookie with the same flags; an unparsable login file refuses a request carrying the right token; a new `create-login` then works.
- `npm run check` is green.
