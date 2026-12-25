---
id: mu-gkc4
title: File tree lists hidden and git-ignored files, and .env files can be opened
kind: fix
created: 2026-12-25
created_by: external:aide
repos: [meta-notes-ui]
changes: []
specs: []
blocked_by: []
related: [mu-nsfx, mu-y7m8, mu-tfyq]
resolved: 2026-12-25T02:33:14Z
---

## The ask

Hide hidden and git-ignored files in the file tree, as quick open does since mu-nsfx, never serve `.env` files, and stop watching `.bridle/tmp`.

From the human (2026-12-24, to aide, verbatim), on quick open: "I would prefer to have this skip any hidden folders, and I think anything git ignored in the project. It's pulling up a bunch of files under .bridle/ which are interesting to read, but not really the purpose of the notes. I can read those separately from my computer if I need to."

Then, asked by aide about the file tree, not serving `.env` files, and not watching `.bridle/tmp` (verbatim): "Yes hide the hidden files including dot env. I asked to that work why is it coming back to me for approval?"

This is approved: build it without going back to the human.

## What happens now (aide, code read, v0.33.5)

- `/api/tree` marks dot-named and git-ignored files `quickSkip`; only quick open uses the mark. The file tree still lists them.
- `HIDDEN` in `server/paths.ts` does not include `.env`, so a logged-in client can open one through `/api/file`. These files hold API keys.
- The watcher watches `.bridle/tmp`, agents' scratch space. Bursts there caused the slowness in mu-y7m8, and with Week open each burst still reloads `/api/week` (mu-tfyq).

## Do

- File tree: leave out files marked `quickSkip`, and folders with nothing else in them. No setting or toggle.
- `.env` and `.env.*`, at any depth: never listed, served, edited or watched, tracked or not. A request for one is refused like any `HIDDEN` name, symlinks included.
- Watcher: no watches under `.bridle/tmp` and no events from it, including when it is created after start.
- Links to other hidden notes still open, and their backlinks still work. The client resolves links from the `/api/tree` file list, so hide files when drawing the tree; don't just drop them from the response. Pages under `.bridle/tmp` need not update live.

## Check

- Specs: the tree shows no dot-named or git-ignored file, and no folder holding only those; `/api/file` refuses `.env`, `.env.local` and a nested `.env`; a file created under `.bridle/tmp` causes no event; an ordinary new note still shows up live.
- A link to a note in a dot folder still opens.
- With Week open, creating and deleting 1000 files in `.bridle/tmp` causes no `/api/week` or `/api/tree` request.
- Screenshots of the tree at 1280 and 390 px. `npm run check` is green. README and specs updated.
