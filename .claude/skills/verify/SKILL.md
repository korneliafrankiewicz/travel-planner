---
name: verify
description: Run lint, typecheck and unit tests for the travel-planner app and, when server/ changed, for the back end too, then report pass/fail. Use before calling a task done, after code changes, or when asked to verify, check or validate the project.
---

# Verify the project

`CLAUDE.md` requires lint and typecheck to pass before a task is done. This skill runs them (plus the unit tests) and reports the result.

## 1. Decide the scope

Run `git status --short` and `git diff --name-only main...HEAD`.

- Changes outside `server/` (or none known): verify the **app**.
- Changes inside `server/`: verify the **server**.
- Both, or unsure: verify both.

The app's tooling ignores `server/`, and the server has its own lint, typecheck and tests, so they are checked separately.

## 2. App (repo root)

Run these one by one, from the repo root, and keep going after a failure so the report is complete:

```bash
npm run lint
npm run typecheck
npm test
```

## 3. Server (`server/`)

```bash
cd server && npm run lint
cd server && npm run typecheck
cd server && npm test
```

## 4. Do not run by default

- `npm run e2e` (Playwright, needs the real back end running). Run it only if the user asks or the change touches auth/API flows, and see `docs/testing.md` first.
- `npm run test:coverage`.

## 5. Report

Give a short table of each command and PASS or FAIL. For every failure, quote the relevant error lines (file, line, message) and say what is likely wrong. Do not hide or summarize away failures, and say plainly which checks were skipped and why.

If something fails, fix it only when the user asked for a fix. Otherwise propose it. Never silence a rule or skip a test to make a check pass.
