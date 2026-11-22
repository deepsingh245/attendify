# AI_CONTEXT — shared handoff (read first)

_Last updated 2026-11-22 by the orchestrator session. Keep this short; link out for detail._

## Project
Attendify: React 18 + Vite + TS SPA for school attendance (admin / teacher / student), with optional face recognition (face-api.js in the browser). Backend is Firebase only: Auth and Firestore on `attendify-3`, Storage on a separate, never-signed-in app (`core-sfh`). Codebase map: `AGENT.md`. Runtime and trust boundaries: `docs/architecture/system-architecture.md`.

## Rules you must follow
`AGENTS.md`: no push, no commit unless asked (stage only), no AI attribution, no destructive git. These are enforced by `.claude/hooks/git-guard.mjs` and `scripts/git-hooks/` (`core.hooksPath`). Use Graphify first for navigation (`docs/architecture/graphify-guide.md`; refresh with `graphify update .`). Skills: `docs/ai/skills-registry.md`. Delegation and file ownership: `docs/ai/agent-responsibilities.md`.

## Where things are
| Need | File |
|---|---|
| Backlog with status and evidence | `plans/TASKS.md` |
| What to do next | `plans/CURRENT_SPRINT.md` |
| Owner decisions blocking work | `plans/BLOCKERS.md` |
| Audit findings (SEC / ARCH / CQ / PERF / UX IDs) | `docs/audits/*.md` |
| Firestore rules design, gaps, deploy checklist | `docs/security/firestore-rules.md` |
| Test layers, latest gate results | `docs/testing/test-strategy.md`, `docs/testing/verification-results.md` |

## State right now
- **Working tree is uncommitted** on `fixes/23-may`. The owner reviews and commits. Agent-written files were staged with `git add` per the owner's global rule.
- Gates: `npm run verify` passes (tsc 0 errors, lint 0 errors, 97 unit tests, build OK). `npm run test:rules` 108/108. `npm run test:git-guard` 34/34.
- 27 tasks DONE, 7 BLOCKED (owner), 12 BACKLOG. P0/P1 code fixes are done. E2E: NOT RUN (B-06).

## Key decisions (2026-11-22)
- Vitest + Testing Library + jsdom added (no prior tests; reuses Vite config). `@firebase/rules-unit-testing@5` and `firebase-tools` added for emulator rules tests (v6 needs firebase 13).
- Rules authorise attendance writes via `classes/{id}.teacherId`, which teachers can't edit, not via `teacher.classes[]`. **The data must be backfilled before deploy** (T-045a).
- Attendance dates are local `YYYY-MM-DD` via `src/lib/date.ts`. Upserts key on student + class + date.
- Role mismatch or missing profile signs the user out; transient lookup errors keep the session.
- Residual npm audit findings (grpc-js, node-fetch) accepted: Node-only paths not in the browser bundle.
- `@types/react-router-dom@5` removed (RR7 ships its own types). `graphify-out/` and `.claude/settings.local.json` are gitignored.

## Blockers (owner)
B-01 guest credentials (including a guest **admin**) are public in the bundle, so rotate them · B-02 backfill `classes.teacherId`, then deploy rules and scrub teacher `password` fields · B-03 storage architecture · B-04 server-side roles · B-05 mock/demo features · B-06 E2E environment · B-07 students changing their face-reference photo.

## Exact next steps for an agent
1. T-045: write `scripts/migrations/` data-fix script(s) with the Admin SDK, **dry-run by default**, for the owner to run: teacherId backfill, attendance classId backfill, UTC-date re-keying, duplicate merge.
2. T-028 scoped attendance queries → T-029 atomic link helper → T-036 attendance % helper.
3. After each change: `npm run verify`, `graphify update .`, then update `plans/TASKS.md` and this file.
