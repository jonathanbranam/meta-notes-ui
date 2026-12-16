+++
id = "mu-rqd2"
title = "Manager role: allow the check, browser tests and ticket commits"
kind = "chore"
state = "pending"
created_at = "2026-12-16T22:43:14.206Z"
updated_at = "2026-12-16T22:43:21.850297200Z"
created_by = "external:orchestrator"
watchers = ["external:orchestrator"]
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
