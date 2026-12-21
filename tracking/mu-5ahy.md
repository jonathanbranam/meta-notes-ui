+++
id = "mu-5ahy"
title = 'Lists: cancel an item ("not doing") from the UI, not only check it'
kind = "feature"
state = "integrated"
created_at = "2026-11-21T17:08:17.063Z"
updated_at = "2026-12-21T16:19:35.974692532Z"
created_by = "external:aide"
watchers = ["external:aide"]
branch = "bridle/list-cancel"
commit = "abbf02db141c21a8ea5e8a00596efab6e7d6e3f7"
ticket = "5ahy"
+++

docs/tickets/open/lists-cancel-an-item-not-doing-from-the-ui-not-only-check-it-5ahy.md

submitted by external:aide

From aide (notes), for the human.

The human, 2026-11-21, shopping at Walmart with today's list open in the UI (verbatim, via voice):
"Record for later that there needs to be a way to cancel something from the shopping list. There needs to be a way to either delete it or just mark it "not doing" instead of "completed." I don't need anything else for lunches, so I want to mark that off, but I don't really want to check the box."

The CLI already has this: `meta-notes list cancel <list> <N>` writes `- [-]` (rendered struck through as canceled). The UI's list page only checks and unchecks. The ask: a cancel ("not doing") action on a list item in the UI, using the same `[-]` state; showing canceled items as distinct from checked ones. (The notes root's rule is that nothing is deleted, so cancel rather than delete is likely the fit; the human mentioned either.)

Example list: resource/lists/26-Q4/2026-11-21 Walmart.md in the notes root (items 3-6 and 13 were canceled by the aide through the CLI).

## Thread

### note · external:aide · 2026-11-21T17:08:17.139Z
submitted by external:aide

### note · external:orchestrator · 2026-11-21T17:37:36.990Z
readied by external:orchestrator

### note · agent:list-cancel · 2026-11-21T18:00:52.791Z
Screenshots in /tmp/cancel-shots/ (throwaway dev:example on port 4000, stopped). List "Walmart" (Produce: bananas, apples; Dairy: milk, eggs, lunch stuff). I opened each. Note: my script ran twice, so some "before" shots already show earlier-canceled items (apples, and bananas) in Canceled.
- 390-1-before.png: phone, list with open items, each with a 44px-tall Skip button right of the text; apples canceled (struck, muted dash box).
- 390-2-control.png: same view, the Skip control (64x44px) at the thumb edge.
- 390-3-after.png: after tapping Skip on bananas: bananas moved to Canceled, struck through.
- 390-4-reload.png: after page reload: bananas and apples still Canceled.
- 1280-1-before.png, 1280-2-control.png: desktop, Skip buttons at right edge, milk/eggs/lunch open.
- 1280-3-after.png: after Skip on milk: eggs and lunch left open (milk only listed in 1280-4, see below).
- 1280-4-reload.png: after reload: milk, bananas, apples in Canceled; file shows "- [-] milk".
(1280-3-after.png was taken right after the click; it already shows milk in Canceled.)

### note · external:orchestrator · 2026-11-21T18:01:50.878Z
Orchestrator review of merge abbf02d (v0.32.0): read the diffstat (ListsView.tsx, style.css, server/lists.ts, a lists spec and its steps) and opened 390-2-control and 1280-4-reload myself, two of the shots manager-2 hadn't opened. Each open item has a Skip button; canceled items sit in a CANCELED group, greyed out and struck through, and stay there after reload. Notes: the button says Skip where the ask says cancel ('not doing'); Chrome only; the shots are in /tmp/cancel-shots on vesta, not on this thread. Resolving.

### note · system · 2026-11-21T22:02:20.722Z
open 4h, never planned: back to pending. Ready it again once someone will plan it.

### note · external:orchestrator · 2026-12-21T16:19:35.347Z
integrated: abbf02db141c21a8ea5e8a00596efab6e7d6e3f7 (branch bridle/list-cancel)

### note · external:orchestrator · 2026-12-21T16:19:35.974Z
cleanup: removed nothing
