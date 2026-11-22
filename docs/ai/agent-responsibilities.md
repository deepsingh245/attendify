# Agent responsibilities

The orchestrator (main session) owns planning, shared foundations, final review and docs. Each implementation agent gets **exclusive file ownership** for a run, and two agents never edit the same file at the same time. Git rules from `AGENTS.md` apply to every agent.

| Agent | Responsibility | Typical files |
|---|---|---|
| Architecture | Maintain Graphify, do impact analysis (`graphify affected`), review cross-module changes | `graphify-out/`, `docs/architecture/` |
| Security | Verify findings, write rules and tests, fix auth, upload and secret issues, review security-sensitive diffs | `firestore.rules`, `tests/rules/`, `src/firebase/*Utils.ts`, `functions/` |
| Backend / data | Firestore access patterns, attendance logic, error handling, query efficiency | `src/firebase/`, `src/features/dashboard/teacher/ClassDetail.tsx` |
| Code quality | Bugs, type safety, React effects and state, dead code | feature pages it is assigned |
| Design | Accessibility, theme tokens, responsive layout, UX states | `src/pages/`, `src/components/`, list and card components |
| QA | Write tests, run `npm run verify` independently, check for regressions | `src/**/*.test.ts(x)`, `docs/testing/` |
| Documentation | `plans/*`, `AI_CONTEXT.md`, decisions, handoff | `plans/`, `AI_CONTEXT.md`, `docs/` |

## Delegation rules
- Read-only investigations can run in parallel. Writes run in parallel only when file sets don't overlap.
- Put shared helpers in place **before** fanning out (for example, `src/lib/date.ts` was created first).
- `package.json` and the lockfile have a single owner per run, because concurrent installs corrupt the lockfile.
- Every agent must run the full `npx vitest run` and `npx tsc -b` before reporting, not just its own tests.
- The orchestrator re-runs every gate and reviews the combined diff before marking anything DONE.

## Ownership used in the 2026-11-22 run
| Agent | Files |
|---|---|
| Security (rules) | `firestore.rules`, `tests/rules/**`, `vitest.rules.config.ts`, `firebase.json` (emulators only), `package.json` |
| Backend (attendance) | `AttendanceUtils.ts`, `ClassDetail.tsx`, `faceDetection.tsx`, `face-api.service.ts`, `GenericTable.tsx`, `AttendanceOverview.tsx` |
| Code quality (data/routing) | `teachersUtils.ts`, `adminUtils.ts`, `studentUtils.ts`, `appRoutes.tsx`, `PrivateRoute.tsx`, `ProfilePage.tsx`, student pages, `AdminStudentDetail.tsx`, `AdminTeacherDetail.tsx` |
| Design | `LoginPage.tsx`, `SignUp.tsx`, layout, `App.tsx`, `ui/sonner.tsx`, `addUserModal.tsx`, class, teacher and student list/card components, `TeacherOverView.tsx`, `TeacherClassOverview.tsx` |
| Orchestrator | `AppSidebar.tsx`, `firebaseUtils.ts`, `src/lib/date.ts`, `functions/`, test setup, git guard, docs |
