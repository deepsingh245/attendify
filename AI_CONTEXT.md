# AI_CONTEXT — shared handoff (read first)

_Last updated 2026-11-22 by the orchestrator session. Keep this short; link out for detail._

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
| Test layers, latest gate results | `docs/testing/test-strategy.md`, `docs/testing/verification-results.md` |

## State right now
- Branch `fixes/audit-hardening` (from `origin/main`, no upstream, **not pushed**). The audit work is in 6 owner commits; the follow-up work is packaged as 8 more commits in a script the owner runs.
- Gates: `npm run verify` passes (tsc 0, lint 0 errors, **131 tests**, build OK). `npm run test:rules` **112/112**. `npm run test:migrations` **3/3**. `npm run test:git-guard` 34/34.
- Rules are **not deployed**, and the migration has **not been run** on production (owner, B-02).

## Key decisions
- **`classes/{id}.teacherId` is the single source of truth** for which teacher owns a class. The UI (`getTeacherClasses`) and the rules both use it. `teacher.classes[]` is legacy, read only for the `completed` flag.
- Students can't change `profilePictureUrl` (face-recognition reference), in the rules, the data layer and the UI.
- No guest or demo logins in code. Demo needs a separate project or explicitly created accounts.
- Attendance dates are local `YYYY-MM-DD` via `src/lib/date.ts`. Upserts key on student + class + date. The migration re-keys old UTC-dated records only with `--fix-utc-dates`.
- Test stack: Vitest + Testing Library + jsdom; rules via `@firebase/rules-unit-testing@5` + emulator; migrations via `firebase-admin@13` + emulator. Residual npm audit findings are accepted (Node-only paths).
- Commits: a mid-session settings `env` override doesn't reach hooks. Use a user-run commit script.

## Blockers (owner)
B-01 rotate leaked guest accounts · B-02 run the migration, then deploy the rules · B-03 storage architecture · B-04 server-side roles · B-05 mock/demo features · B-06 E2E environment.

## Exact next steps for an agent
1. T-034 face-photo delete confirm + Storage delete → T-046 client `markedBy`/`markedAt` → T-041 404 and sidebar active state → T-038 `_headers`. T-048 and T-031/T-032 need a design or visual review.
2. After each change: `npm run verify` (+ `test:rules` / `test:migrations` if touched), `graphify update .`, then update `plans/TASKS.md` and this file.
