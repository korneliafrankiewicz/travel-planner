# travel-planner

Expo / React Native app. See `AGENTS.md` for Expo-specific instructions. The back end (Node.js) lives in `server/` with its own lint, typecheck and tests (see `docs/backend.md`); the app's tooling ignores it. Documentation lives in `docs/` (start at `docs/README.md`); keep it up to date when behavior, setup or conventions change.

## Rules

- All code, comments, file names, commit messages, branch names and docs are in English.
- User-facing text only via i18n files (`en`, `pl`) using English translation keys. No hard-coded strings or colors in components.
- Arrow functions for components, hooks and helpers.
- Comments only where the code cannot say it: a non-obvious reason (platform or library quirk, security constraint, workaround), or a directive or `TODO`. No comments that repeat the code, describe types or fields, or label sections.
- Code used by several modules lives in `src/shared`; code used by several screens of one module lives in that module's own `components`, `hooks`, `schema`, `store` or `utils`. Keep source files under about 200 lines and test files under about 450; split by responsibility.
- Structure: `src/modules/<module>/screens/<Screen>/` with `components`, `hooks`, `schema`, `store`, `utils` created only when needed. Files in `src/app/` are thin re-exports.
- Font sizes and weights only via `typography` in `src/shared/theme/typography.ts` (spread a text style, add only the color). No inline `fontSize` or `fontWeight` in components.
- Light and dark themes, `en` and `pl` languages from the start.
- Secure storage holds tokens only, never passwords.
- Install packages with `npx expo install`.
- Lint and typecheck must pass before a task is done.
- Secrets live only in `.env`, never committed.
