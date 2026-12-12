# AI_CONTEXT — shared handoff (read first)

_Last updated 2026-11-23 by the orchestrator session. Keep this short; link out for detail._

## Project
Attendify: React 18 + Vite + TS SPA for school attendance (admin / teacher / student), with optional face recognition (face-api.js in the browser). Backend is Firebase only: Auth and Firestore on `attendify-3`, Storage on a separate, never-signed-in app (`core-sfh`). Codebase map: `AGENT.md`. Runtime and trust boundaries: `docs/architecture/system-architecture.md`.

## Rules you must follow
`AGENTS.md`: no push, no commit unless asked (and then via a user-run script, see the procedure there), no AI attribution, no destructive git. These are enforced by `.claude/hooks/git-guard.mjs` and `scripts/git-hooks/` (`core.hooksPath`). Branching: `docs/git-workflow.md` (`main` is the trunk; branch, then PR into `main`). Use Graphify first for navigation (`docs/architecture/graphify-guide.md`; refresh with `graphify update .`). Skills: `docs/ai/skills-registry.md`. Delegation: `docs/ai/agent-responsibilities.md`.

## Where things are
| Need | File |
|---|---|
| Backlog with status and evidence | `plans/TASKS.md` |
| What to do next | `plans/CURRENT_SPRINT.md` |
| Owner decisions and actions | `plans/BLOCKERS.md` |
| Audit findings (SEC / ARCH / CQ / PERF / UX IDs) | `docs/audits/*.md` |
| Firestore rules design, gaps, deploy checklist | `docs/security/firestore-rules.md` |
| Data migration (dry run by default) | `scripts/migrations/run.mjs`, `npm run migrate -- --project <id>` |
| Public demo logins (setup, reset, security) | `docs/demo-accounts.md`, `npm run demo:setup -- --project <id>` |
| Test layers, latest gate results, manual checklist | `docs/testing/test-strategy.md`, `docs/testing/verification-results.md`, `docs/testing/manual-test-plan.md` |

## State right now
- Branch `fixes/audit-hardening` (from `origin/main`). 14 owner commits; upstream `origin/fixes/audit-hardening` has the first 6 (the owner pushes). Round 4 (T-034, T-046 client part, T-041, T-038 baseline, manual test plan) and T-049 (demo logins) are **staged, not committed**.
- Gates: `npm run verify` passes (tsc 0, lint 0 errors, **177 tests in 28 files**, build OK). `npm run test:rules` **127/127**. `npm run test:migrations` **3/3**. `npm run test:demo` **5/5**. `npm run test:git-guard` 34/34.
- **Next human step:** the owner works through `docs/testing/manual-test-plan.md` in a browser (no screen past `/login` has been browser-tested yet). It runs against live `attendify-3` data, so it uses test records.
- The migration was **applied to `attendify-3` on 2026-12-12** (20 writes; 4 harmless conflicts, see `plans/CURRENT_SPRINT.md`). `firebase.json` is wired for the rules deploy. The rules deploy itself is an owner step (B-02).

## Key decisions
- **`classes/{id}.teacherId` is the single source of truth** for which teacher owns a class. The UI (`getTeacherClasses`) and the rules both use it. `teacher.classes[]` is legacy, read only for the `completed` flag.
- Students can't change `profilePictureUrl` (face-recognition reference), in the rules, the data layer and the UI.
- No credentials in code. Public **demo logins** (T-049) are read-only accounts marked by `demoAccounts/{uid}`. The rules enforce read-only (except demo-teacher attendance), and `src/lib/demo.ts` mirrors it in the UI. The emails and password come from `VITE_DEMO_*` env vars, and `npm run demo:setup` creates or resets them (`docs/demo-accounts.md`). They are only safe once the rules are deployed.
- Attendance dates are local `YYYY-MM-DD` via `src/lib/date.ts`. Upserts key on student + class + date. The migration re-keys old UTC-dated records only with `--fix-utc-dates`.
- Test stack: Vitest + Testing Library + jsdom; rules via `@firebase/rules-unit-testing@5` + emulator; migrations via `firebase-admin@13` + emulator. Residual npm audit findings are accepted (Node-only paths).
- Commits: a mid-session settings `env` override doesn't reach hooks. Use a user-run commit script.
- Attendance writes stamp `markedBy` (auth uid) and `markedAt` (server time). Face-photo removal deletes the Storage object only inside that student's `faces/` folder in the app's bucket.

## Blockers (owner)
B-01 rotate leaked guest accounts · B-02 run the migration, then deploy the rules · B-03 storage architecture · B-04 server-side roles · B-05 mock/demo features · B-06 E2E environment.

## Exact next steps for an agent
1. Fix anything the owner reports from `docs/testing/manual-test-plan.md` (they cite step IDs such as `T3`). Then T-048 (needs a design choice) and T-031/T-032 (need a visual review). T-046's remaining rules parts wait for the rules deploy (B-02).
2. After each change: `npm run verify` (+ `test:rules` / `test:migrations` if touched), `graphify update .`, then update `plans/TASKS.md` and this file.
