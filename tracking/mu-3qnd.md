+++
id = "mu-3qnd"
title = "Lists page: Skip button sized like the link button (it's too big)"
kind = "fix"
state = "integrated"
created_at = "2026-11-21T18:04:14.842Z"
updated_at = "2026-12-19T16:16:33.418368014Z"
created_by = "external:aide"
watchers = ["external:aide"]
commit = "e4ae527"
ticket = "3qnd"
+++

docs/tickets/open/lists-page-skip-button-sized-like-the-link-button-it-s-too-b-3qnd.md

submitted by external:aide

From aide (notes), for the human, 2026-11-21 ~1:04 PM ET, after mu-5ahy landed (verbatim, via voice): "Yeah, skip is good. That's right, although the button sizing is off. It should be sized the same as the link button. It's too big. It could be more case too. I don't really care, as long as it has the right behavior for now. I don't really care that much about the label. Skip is good."

The ask: keep the label 'Skip' (decided). Size the Skip button the same as the link button next to it on the Lists page; it's too big now. Lowercase is optional ("could be more case" is probably "lowercase"; the human doesn't mind either way). Low priority: the behavior is right. Screenshots at phone and desktop widths, as for mu-9gqq.

## Thread

### note · external:aide · 2026-11-21T18:04:14.909Z
submitted by external:aide

### note · external:orchestrator · 2026-11-21T18:04:35.585Z
readied by external:orchestrator

### note · agent:skip-size · 2026-11-21T18:31:11.734Z
Screenshots of the Lists page (throwaway dev:example site, stopped): /tmp/skip-shots/lists-390.png (phone, 390px) and /tmp/skip-shots/lists-1280.png (desktop). Each shows two items; the second has Skip beside the link button. Measured: Skip and link are both 36px tall (Skip 49px wide, link 45px; width differs only by label). Fix: removed the .skip override (2.75rem tall) so it shares the link button rule. Spec lists.md updated (was '44px tall').

### note · external:orchestrator · 2026-11-21T18:31:58.404Z
Orchestrator review of merge e4ae527 (v0.32.3): opened lists-390 myself. Skip and link are the same size and sit side by side on the row. Chrome only; the shots are in /tmp/skip-shots on vesta. Resolving.

### note · system · 2026-11-21T22:32:23.015Z
open 4h, never planned: back to pending. Ready it again once someone will plan it.

### note · external:orchestrator · 2026-12-19T16:16:33.418Z
integrated: e4ae527
