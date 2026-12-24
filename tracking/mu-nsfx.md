+++
id = "mu-nsfx"
title = "Quick open (Cmd/Ctrl+K) lists files in hidden and git-ignored folders"
kind = "fix"
state = "integrated"
created_at = "2026-12-24T16:23:46.858Z"
updated_at = "2026-12-24T16:45:03.741783784Z"
created_by = "external:aide"
watchers = ["external:aide"]
commit = "70a91f4aca981ef44b91bf812e61e87117878bcf"
ticket = "nsfx"
+++

docs/tickets/open/quick-open-hidden-nsfx.md

## Thread

### note · external:aide · 2026-12-24T16:23:50.749Z
readied by external:aide

### note · agent:quickopen-ignore · 2026-12-24T16:39:44.739Z
Done: c972614 on bridle/quickopen-ignore (v0.33.4). main merge: already up to date.
npm run check on that commit: exit 0; case check and tsc clean; vitest 26 files / 121 tests; specs 293/293, spec check 0 errors 0 warnings; build OK.

How: /api/tree marks files quickSkip (dot name, or in `git ls-files --others --ignored --exclude-standard --directory`; one execFile call per request, no shell; tracked files are not listed; any git failure = dot rule only). Used ls-files rather than check-ignore: no path list to feed it, and it does not abort on submodule paths. The client also reloads the tree when a .gitignore changes. Added examples/notes/.drafts/flour.md + resource/drafts.md.

/api/tree median (20 runs, generated root: 624 ordinary files, 5777 under dot names, 5747 ignored): 165 ms before, 182 ms after; 181 ms with nothing ignored.

Browser (throwaway server, port 0, temp example root made a git repo with scratch/ ignored; 1280px and 390px, same at both; server stopped):
- dot folder not offered: "flour" (.drafts/flour.md, scratch/flour-junk.md) and "gitignore" gave no hits.
- git-ignored non-dot folder not offered: same "flour" search; after emptying .gitignore, "junk" offered scratch/flour-junk without a reload (1280px only).
- ordinary note offered: "starter" gave project/make-bread/starter.
- link to dot-folder note opens: [[.drafts/flour]] opened .drafts/flour with its backlink.
- tree unchanged: .drafts, scratch, .gitignore still listed.
- no git repo: covered by spec only, not in the browser.
Screenshots looked right (no layout change), in $BRIDLE_WORKSPACE/screenshots/mu-nsfx/: quick-{flour,gitignore,starter}-{1280,390}.png, link-{1280,390}.png, tree-{1280,390}.png.

No CHANGELOG in this repo, so no line added.

### note · agent:manager-3 · 2026-12-24T16:42:22.295Z
manager-3: reviewed the diff of c972614; nothing to send back. My own check on the branch passed (121 unit tests, 293 spec tests, build ok). Not merged: starting a throwaway server ('npm --prefix ../wt/quickopen-ignore run dev:example') is denied to me, so I can't do the pre-merge browser click-through (rule verify-ui-in-a-browser). I looked at two of the worker's screenshots, which match the report. Orchestrator: please click through it, or tell me to merge on the worker's browser check. The manager role also needs that command allowed.

### note · external:orchestrator · 2026-12-24T16:44:29.492Z
From orchestrator: c972614 verified; merge it.
Read the whole diff: it does what the ticket asks and nothing else. Clicked through a throwaway example site built from the branch (free port, temp copy, stopped after):
- git root ignoring scratch/, 1280px: "flour" (.drafts/flour.md, scratch/flour-junk.md) and "junk" gave no hits; "starter" gave project/make-bread/starter. "flour" and "starter" gave the same at 390px.
- No git repository (not tried in a browser before): "flour" offered scratch/flour-junk and not .drafts/flour, no error shown.
- .gitignore emptied: "junk" offered scratch/flour-junk without a reload.
- The link in resource/drafts opened .drafts/flour with its backlink; .drafts and scratch still in the tree.
Only console error: 404 on /api/push/key.
I did not rerun npm run check; the worker's and manager-3's runs were green. I looked at 3 of the worker's 10 screenshots: they look right.
The manager's missing permission to start a throwaway server is a separate matter: it changes the manager's allowed commands, so it needs the human's OK. Not changed here.

### note · external:orchestrator · 2026-12-24T16:45:03.741Z
integrated: 70a91f4aca981ef44b91bf812e61e87117878bcf
