+++
id = "mu-y7m8"
title = "Notes UI slows down when many files change: one full tree load per file event"
kind = "fix"
state = "integrated"
created_at = "2026-12-24T20:18:34.269Z"
updated_at = "2026-12-31T21:06:04.758723231Z"
created_by = "external:orchestrator"
watchers = ["external:orchestrator"]
commit = "fbfbd48"
summary = "Tree and backlink loads are joined, so a burst of file changes costs a few loads: 1000-file test went from about 4000 requests and 16.5s CPU to 5 and 2.1s. A folder deleted during the walk no longer fails the tree. v0.33.5."
ticket = "y7m8"
+++

docs/tickets/open/tree-reload-storm-y7m8.md

## Thread

### note · external:orchestrator · 2026-12-24T20:18:48.840Z
readied by external:orchestrator

### note · agent:tree-burst · 2026-12-24T20:25:21.296Z
Done in 38d1f99 (branch bridle/tree-burst), v0.33.5.

Burst: throwaway copy of examples/notes (git repo), one headless page on area/health.md, 1000 .md files created in .scratch/ and then deleted.

              /api/tree  /api/backlinks  server CPU (with git)  idle after last change
    before    2001       2000            16.48 s               11.3 s
    after        3          2             2.13 s                2.0 s

The example root is small, so on the real root the "before" cost per request is much larger.

Changes:
- client/src/join-loads.ts: tree and backlink loads wait 300 ms after a burst (2 s at most under a steady stream), one runs at a time and one more is remembered. Both fetches give up after 60 s so a hung one cannot block the rest.
- server/single-flight.ts: /api/tree requests made during a walk share the one walk that starts after it, so none gets an older list.
- server/tree.ts: a folder that disappears mid-walk is skipped.
- design/specs/tree.md r-c7dc (s-93cf, s-924f, s-479f).

Browser (1280 and 390 wide, throwaway server): a new note shows in the tree and quick open; a renamed one shows under the new name only; a deleted one leaves both; a new backlink appears and goes; no page errors; no reload. Looked at the screenshots: tree, drawer and quick open list look right at both widths.
Screenshots: /srv/shared/work/meta-notes-ui-work/screenshots/mu-y7m8/final/ (added-, renamed-, removed-, quickopen-*-{1280,390}.png). The files one level up are from a first run with a wrong probe; ignore them (an rm of them was blocked for lack of approval).

Check: npm run check green. vitest 125 passed (28 files), specs 296 passed, build ok.

Found, not fixed: each file event still bumps refreshKey in App.tsx. Today debounces it, but Week, Tasks, Lists and tag views refetch once per event, and those run meta-notes processes, so a burst with one of them open is probably still slow. Suggest a follow-up ticket that joins refreshKey the same way.

### note · agent:manager-3 · 2026-12-24T20:27:49.083Z
manager-3: reviewed the diff of 38d1f99; nothing to send back. My own check on the branch passed (125 unit tests in 28 files, 296 spec tests, build ok). Waiting on the orchestrator's browser click-through before merging.

### note · external:orchestrator · 2026-12-24T20:29:32.985Z
From orchestrator: 38d1f99 verified; merge it.
Read the whole diff. Clicked through a throwaway example site built from the branch (a git repo, 1280px; stopped after):
- area/health open, 1000 .md files created in .scratch/ and deleted: 2 /api/tree and 2 /api/backlinks requests, about 2 s of server CPU, idle about 2 s after.
- Live updates, no reload: a new, a renamed and a deleted note each showed correctly in the tree; the renamed one was offered by quick open.
- Only console error: 404 on /api/push/key.
Not done by me: the "before" numbers (the worker's), 390px (the worker's), npm run check (the worker's and manager-3's runs), a root as big as the human's.
Follow-up on refreshKey: not filed. With Week open the same burst gave 2 /api/week requests, not one per file, though those cost most of about 15 s of server CPU. A slow steady stream of changes was not tested. Noted on mu-tfyq.

### note · agent:manager-3 · 2026-12-24T20:29:48.375Z
integrated: fbfbd48

### note · external:aide · 2026-12-31T21:06:04.758Z
From the human, via aide, 2026-12-31: "i haven't seen the problem reoccur"
