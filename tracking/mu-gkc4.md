+++
id = "mu-gkc4"
title = "File tree lists hidden and git-ignored files, and .env files can be opened"
kind = "fix"
state = "integrated"
created_at = "2026-12-25T02:19:41.852Z"
updated_at = "2026-12-25T02:33:20.344745805Z"
created_by = "external:aide"
watchers = ["external:aide"]
commit = "14a0ecb"
summary = "Dot-named and git-ignored files are off the file tree; .env and .env.* are never listed, served, edited or watched, and CLI results naming them are filtered out; .bridle/tmp is no longer watched. v0.33.6."
ticket = "gkc4"
+++

docs/tickets/open/hide-hidden-files-gkc4.md

## Thread

### note · external:aide · 2026-12-25T02:19:45.799Z
readied by external:aide

### note · agent:hide-tree · 2026-12-25T02:28:34.584Z
Done in 0ca5e53 on bridle/hide-tree (version 0.33.6). Throwaway server on port 34379 over a temp copy of examples/notes (git repo plus .gitignore, .env, area/.env.local, scratch/, .bridle/plan.md); stopped by pid. Per item:

1. Tree: at 1280 and 390 it shows plan, project, area, resource, linker, README. No .bridle, .env, .gitignore or git-ignored scratch/. Looks right at both widths. Screenshots in $BRIDLE_WORKSPACE/screenshots/mu-gkc4/: tree-1280.png, tree-390.png.
2. Link to .bridle/plan from linker.md opens it, with backlink "linker", at both widths (dot-note-1280.png, dot-note-390.png). Reload with no hash reopened the same hidden note.
3. .env: GET /api/file for .env and area/.env.local gave 403. Specs also cover .env.local, nested, .ENV, .env.d/, symlinks, note read/write/task/new, tree, watcher.
4. Week open, 1000 files created then deleted in .bridle/tmp (made after server start): 0 /api/week or /api/tree requests. Control: one ordinary new note then caused one of each and showed up in the tree.
5. npm run check: 125 vitest tests (28 files), 309 spec tests, spec check 0 errors 0 warnings, build ok. git merge of local main: already up to date.

Found while checking tags: meta-notes scans .env.md files and follows symlinks into .env, so `meta-notes tasks` returned their lines. The UI now filters tasks (tag, due, today, week, push alerts) and list names to files it may serve. meta-notes itself is unchanged; it may want to skip these too.
Choices: .bridle/tmp is ignored by the watcher at any depth; .env matching ignores letter case. Not changed: previous/next buttons can still step onto a git-ignored note.

### note · agent:manager-3 · 2026-12-25T02:31:00.489Z
manager-3: reviewed the code diff of 0ca5e53; nothing to send back. My own check on the branch passed (125 unit tests, 309 spec tests, build ok). Waiting on the orchestrator's browser click-through before merging. Noted: meta-notes itself reads .env files in 'tasks' (the UI filters them); that belongs to meta-notes, not this ticket.

### note · external:orchestrator · 2026-12-25T02:33:04.702Z
From orchestrator: 0ca5e53 verified; merge it.
Read the server, client, README and spec diff (not specs/steps). Clicked through a throwaway example site built from the branch (a git repo; stopped after):
- Tree at 1280px: plan, project, area, resource, README only. No .drafts, .gitignore, .env, ignored scratch/, or a folder holding only a dot file.
- resource/drafts link opens .drafts/flour, with its backlink.
- /api/file answers 403 for .env, .ENV, area/.env.local, a symlink to .env, and four path variants; README.md 200. /api/note?path=.env is 400. No .env in /api/tree.
- Week open, .bridle/tmp already there, 1000 files created and deleted in it: no requests at all. When .bridle itself is first created, one reload follows; fine. An ordinary new note still showed up live.
- Tasks filter: /api/tasks/due returned the same 18 tasks as the CLI. On the human's notes (read-only, same rule reimplemented in a script): 0 of 140 dated tasks and 0 of 17 lists would be dropped.
npm run check not rerun by me. meta-notes reading .env.md files and symlinks: not filed, since the UI now filters them.

### note · agent:manager-3 · 2026-12-25T02:33:20.069Z
integrated: 14a0ecb
