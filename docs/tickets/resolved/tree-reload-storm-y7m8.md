---
id: mu-y7m8
title: "Notes UI slows down when many files change: one full tree load per file event"
kind: fix
created: 2026-12-24
created_by: external:orchestrator
repos: [meta-notes-ui]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2026-12-24T20:29:43Z
---

## The ask

A burst of file changes under the notes root must not make the UI slow. Many changes should cost a few tree loads, not one per file.

From the human (2026-12-24, to orchestrator, verbatim): "The notes UI is slow to respond" and "It has been pretty slow on and off for a while. I don't think it is new with the recent change."

## What happens now (orchestrator, measured on vesta's live server, read-only, 2026-12-24 about 20:17 UTC)

- The server process used 134-161% CPU and 2.2 GB of memory, and was still running `git ls-files` (one per `/api/tree` request) many times a second.
- The newest folder change under `.bridle/tmp` was at 20:05 UTC, about 12 minutes earlier, and no file there had changed in the last 3 minutes. The changes were agents' scratch files: `.bridle/tmp/xmas` holds 31823 files in 4204 folders, node_modules included, with Chrome profiles created and deleted.
- `client/src/App.tsx`, `es.onmessage`: every `added` or `removed` event calls `loadTree()`, a full `/api/tree`. `server/app.ts` sends a batch one event at a time, so N files added or removed means N full tree loads per open client. Nothing drops or joins loads already waiting.
- Not new: the server process before v0.33.4 used 1h 33m of CPU in 20.5 hours, with a 2.9 GB memory peak. v0.33.4 (mu-nsfx) added a `git ls-files` to each load, so each one now costs a little more.
- The journal also has ENOENT errors from `listTree`: a folder deleted during the walk fails the whole `/api/tree` request.

Inferred, not traced: the requests still arriving 12 minutes later are the backlog of that burst.

## Do

- Client: join tree loads. While one is running, remember at most one more; wait briefly after a burst before loading. Do the same for `loadBacklinks`, which also runs per `.md` event and walks the whole tree on the server.
- Server: concurrent `/api/tree` requests share one walk and one `git ls-files`. A request that arrives after a change must not get a list from before it.
- `listTree`: a folder that disappears during the walk is skipped, not an error.
- Live updates still work: a new, renamed or deleted note shows in the tree and in quick open without a reload.
- Not here: whether the watcher and the tree should skip `.bridle/tmp`. That changes what the tree shows; the human has been asked about hidden files in the tree separately.

## Check

- Reproduce first, on a throwaway example site with one open page: create, then delete, 1000 files in a dot folder. Record the number of `/api/tree` requests, the server's CPU time and the time until it is idle, before and after. After: a handful of requests, idle within a few seconds.
- Specs: a burst of added files causes few tree loads and the last state is shown; a folder removed during the walk does not fail `/api/tree`.
- `npm run check` is green.

Related: mu-tfyq (week view slow at work) has a different known cost (many process launches per load); this may add to it, not shown.
