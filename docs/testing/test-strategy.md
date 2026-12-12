# Test strategy

The project had no tests before 2026-11-22. This is what exists now and what each layer is for.

## Layers
| Layer | Tool | Location | Runs against | Command |
|---|---|---|---|---|
| Unit (pure logic) | Vitest | `src/lib/*.test.ts`, `functions/src/*.test.ts` | nothing external | `npm test` |
| Data-layer unit | Vitest + `vi.mock('./firebaseUtils')` / `firebase/firestore` | `src/firebase/*.test.ts` | mocks only, never real Firebase | `npm test` |
| Component | Vitest + Testing Library + jsdom | `src/**/*.test.tsx` | mocked Firebase modules, `MemoryRouter` | `npm test` |
| Security rules | `@firebase/rules-unit-testing` 5 + Firestore emulator | `tests/rules/` | local emulator, project `demo-attendify` | `npm run test:rules` (Java 21+) |
| Repo safeguards | Node script | `scripts/test-git-guard.mjs` | a throwaway temp repo | `npm run test:git-guard` |
| Data migration | Vitest (pure planner) + Admin SDK against the Firestore emulator | `scripts/migrations/*.test.mjs` | planner: nothing external; runner: local emulator `demo-attendify` | `npm test` (planner), `npm run test:migrations` (end to end) |
| E2E / UI | **NOT RUN**, see below | — | — | — |

## Rules for tests
- Never touch the real `attendify-3` or `core-sfh` projects. Emulator project ids must start with `demo-`, which guarantees no real backend.
- Every bug fix gets a regression test that fails on the old code.
- Don't use skipped tests, `.only`, or weakened assertions. If a test can't run, record `NOT RUN` and the reason in `verification-results.md`.
- `npm run test:demo` runs `scripts/demo/setup.mjs` end to end against the Auth and Firestore emulators (project `demo-attendify`).
- Browser checks the automated suites can't cover are listed per role in `manual-test-plan.md`. Update it when a change adds or alters something a user can see.
- `src/test/setup.ts` clears `localStorage` and the DOM after every test.

## Why there is no E2E yet
Every screen except `/login` needs a Firebase-authenticated user with role documents. Running E2E safely needs either the Auth and Firestore emulators with seeded users and the app pointed at them through `connectAuthEmulator`/`connectFirestoreEmulator` (a code change that needs an env-flag design), or a dedicated test Firebase project. The guest accounts in production are not acceptable test fixtures. This is tracked as T-030 (blocked on B-06).

## Coverage priorities (next)
1. Attendance save path end to end against the emulator (rules plus `AttendanceUtils`).
2. `appRoutes` role resolution (wrong role, missing doc, sign-out).
3. Admin create, edit and delete of students and teachers, including link consistency (ARCH-04).
4. Playwright smoke test of `/login` (renders, role buttons are keyboard reachable) once a Playwright dependency is approved.
