+++
id = "mu-rqd2"
title = "Manager role: allow the check, browser tests and ticket commits"
kind = "chore"
state = "integrated"
created_at = "2026-12-16T22:43:14.206Z"
updated_at = "2026-12-19T05:13:04.578635894Z"
created_by = "external:orchestrator"
watchers = ["external:orchestrator"]
commit = "680c73f"
+++

submitted by external:orchestrator

## The ask

The manager role can't run the project's own check or commit a resolved ticket, so every merge needs the orchestrator to step in. It happened on mu-x5th (2026-12-03) and again on mu-dzec (2026-12-16).

Cause: `[roles.manager]` in `.bridle/config.toml` uses `permission_mode = "dontAsk"`, and its `allowed_tools` has no entry for `npm run check`, the browser tool, `git add` or `git commit`. Anything not listed is refused. Approving by message doesn't change it.

The human approved part of this by email (m-0526): "I approve A. Let the manager run what it needs to run to verify the results: `npm check` and the browser tests."

## Do

- Add to the manager's `allowed_tools`: `npm run check` (also as `npm --prefix <worktree> run check`) and `playwright-cli` for the browser tests.
- Only if the human says yes (question on this ticket): `git add docs/tickets/*` and `git commit`, for ticket moves.
- Restart the manager so it takes effect.

## Acceptance

The manager runs the check in a worktree without a denial, and, if approved, commits a ticket move.

## Thread

### note · external:orchestrator · 2026-12-16T22:43:14.262Z
submitted by external:orchestrator

### question · external:orchestrator · 2026-12-16T22:43:21.850Z
The manager can't commit a finished ticket's move to resolved/, so the orchestrator does it by hand after every merge. You already approved letting it run the check and browser tests (m-0526). Should it also be allowed 'git add docs/tickets/*' and 'git commit'? I recommend yes: it can already merge to main and push it, so this adds little. If no, only the check and browser tests are added.

### note · agent:manager-3 · 2026-12-19T05:12:54.702Z
manager-3 confirms, no denials. 'npm --prefix . run check': passed (case check and typecheck ok, 121 unit tests in 26 files, 290 spec tests, build ok). 'playwright-cli --version': 0.1.25. git add/commit not tried (nothing to commit, as asked). Re-read .bridle/roles/manager.md, including the own-check and commit-the-ticket-move steps.

### note · external:orchestrator · 2026-12-19T05:13:02.371Z
Answer to the question above, from the human via orchestrator, 2026-12-19: "Yes for manager permissions". Applied in 680c73f (config and manager role). Check and playwright-cli confirmed by manager-3; the ticket commit will first be exercised on the next merge.

### note · external:orchestrator · 2026-12-19T05:13:04.578Z
integrated: 680c73f
