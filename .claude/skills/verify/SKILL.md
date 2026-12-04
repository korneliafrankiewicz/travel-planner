---
name: verify
description: Remove unneeded comments from the changed code, then run lint, typecheck and unit tests for the travel-planner app and, when server/ changed, for the back end too, and report pass/fail. Use before calling a task done, after code changes, or when asked to verify, check or validate the project.
---

# Verify the project

`CLAUDE.md` requires lint and typecheck to pass before a task is done. This skill first removes comments the code does not need, then runs the checks (plus the unit tests) and reports the result.

## 1. Decide the scope

Run `git status --short` and `git diff --name-only main...HEAD`.

- Changes outside `server/` (or none known): verify the **app**.
- Changes inside `server/`: verify the **server**.
- Both, or unsure: verify both.

The app's tooling ignores `server/`, and the server has its own lint, typecheck and tests, so they are checked separately.

## 2. Comments and file size (changed files only)

List what this change added or touched:

```bash
git diff -U0 HEAD -- '*.ts' '*.tsx' '*.js' | grep -E '^\+\s*(//|/\*|\*|\{/\*)'
git diff -U0 main...HEAD -- '*.ts' '*.tsx' '*.js' | grep -E '^\+\s*(//|/\*|\*|\{/\*)'
```

Read each added comment, and in every changed file also the comments around the lines that changed. **Delete the comment** unless deleting it would let a competent developer make a real mistake. Keep only:

- a non-obvious **reason** that cannot be read from the code: a platform or library quirk, a security constraint, an ordering dependency, a workaround, a limit that comes from outside;
- directives and markers: `eslint-disable`, `@ts-expect-error`, `@jest-environment`, `TODO` with what to do.

Delete everything else, in particular comments that:

- repeat the code, a name or a type ("The trip entity...", "Returns the user", `// loop over trips`);
- describe a field, prop, parameter or return value;
- explain a rule of the domain that the code or its tests already show ("Past dates are valid here...");
- label a section, or narrate steps one after another;
- are JSDoc-style blocks around a function whose name already says it.

Rules for the cleanup:

- Never change code. Count the lines with `eslint-disable`, `@ts-expect-error` and `@jest-environment` before and after: the counts must be equal.
- Apply this directly: it is the project's rule (`CLAUDE.md`), not a suggestion, and it does not change behavior. Say how many comments were removed and from which files.
- A comment that stays is one or two lines at most.

Then check the size of every changed source file with `wc -l`. A source file of more than about 200 lines (translation files and sample data excepted) or a test file of more than about 450 lines should be split into smaller files that each do one thing. If the change made the file grow past the limit, split it as part of this task; otherwise only report it.

## 3. App (repo root)

Run these one by one, from the repo root, and keep going after a failure so the report is complete:

```bash
npm run lint
npm run typecheck
npm test
```

## 4. Server (`server/`)

```bash
cd server && npm run lint
cd server && npm run typecheck
cd server && npm test
```

## 5. Do not run by default

- `npm run e2e` (Playwright, needs the real back end running). Run it only if the user asks or the change touches auth/API flows, and see `docs/testing.md` first.
- `npm run test:coverage`.

## 6. Report

Give a short table of each command and PASS or FAIL, plus the comment cleanup (how many comments were removed, from which files) and any file that is over the size limit. For every failure, quote the relevant error lines (file, line, message) and say what is likely wrong. Do not hide or summarize away failures, and say plainly which checks were skipped and why.

If something fails, fix it only when the user asked for a fix. Otherwise propose it. Never silence a rule or skip a test to make a check pass.
