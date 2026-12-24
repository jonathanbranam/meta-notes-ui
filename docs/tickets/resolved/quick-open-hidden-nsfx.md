---
id: mu-nsfx
title: Quick open (Cmd/Ctrl+K) lists files in hidden and git-ignored folders
kind: fix
created: 2026-12-24
created_by: external:aide
repos: [meta-notes-ui]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2026-12-24T16:44:40Z
---

## The ask

Quick open (Cmd/Ctrl+K) should offer only the notes project's own files: skip anything in a hidden (dot) folder and anything git ignores.

From the human (2026-12-24, to aide, verbatim): "new ticket and fix: When I go to open a file with cmd-k in the UI, it searches through hidden folders as well. I would prefer to have this skip any hidden folders, and I think anything git ignored in the project. It's pulling up a bunch of files under .bridle/ which are interesting to read, but not really the purpose of the notes. I can read those separately from my computer if I need to. Can you check how this behaves and look at the local notes project to see all the files it will potentially open. Thanks!"

## What happens now (aide, code read and files counted, v0.33.3)

- `/api/tree` (`server/tree.ts`, `listTree`) skips only four names: `.git`, `.venv`, `.meta-notes-cache`, `node_modules` (`HIDDEN` in `server/paths.ts`). Every other dot folder is listed, and `.gitignore` is not read.
- Quick open searches that whole list (`client/src/App.tsx`: `flattenFiles(tree)`, then `quickOpen` in `client/src/notes.ts`).

The human's notes root on vesta, 2026-12-24, with the same skip rules:

| Files | Count | Markdown |
|---|---|---|
| Offered now | 6401 | 2852 |
| Under a dot name (5745 of them in `.bridle/tmp`) | 5777 | 2298 |
| Git-ignored (all of them also under a dot name) | 5747 | 2278 |
| Left after both rules | 624 | 554 |

So the dot rule alone fixes today's case. The git rule covers an ignored folder without a dot, which the human also asked for.

## Do

- Quick open leaves out a file when any segment of its root-relative path starts with `.` (dot files included), or when git ignores it. Use git's own answer (for example `git check-ignore --stdin`), not a home-made `.gitignore` parser; a tracked file is not ignored.
- With no git repository or no `git` binary, only the dot rule applies, with no error.
- Quick open only. The file tree, links to such files, backlinks, live updates and reopening the last page keep working as now. The tree and quick open share `/api/tree`, so don't just drop the files there: mark them, or filter for quick open.
- Do not add names to `HIDDEN`: that also blocks serving and links.

## Check

- Spec scenarios for quick open: a file in a dot folder is not offered; a git-ignored file without a dot is not offered; an ordinary note is; with no git repository the dot rule still applies.
- A link to a note in a dot folder still opens.
- `/api/tree` time before and after on a root with about 6400 files: no noticeable slowdown.
- `npm run check` is green.

Out of scope: hiding these files from the file tree (asked of the human separately).
