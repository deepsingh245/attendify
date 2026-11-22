# Verification results

Newest first. Each entry records exactly what was run and what happened. `NOT RUN` entries give the reason.

## 2026-11-22: end of the audit and fix session (working tree, uncommitted)

| Gate | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` (`tsc -b`) | **PASS, 0 errors** (baseline: 24) |
| Lint | `npm run lint` | **PASS, 0 errors**, 4 warnings (`react-refresh/only-export-components` in shadcn `ui/` files and `theme-provider.tsx`; left as is) (baseline: 12 errors) |
| Unit and component tests | `npm test` | **PASS, 97/97 in 15 files** (baseline: no tests) |
| Production build | `npm run build` | **PASS.** Main chunk 2,232 kB → **943 kB** (gzip 589 → 260 kB). face-api/TensorFlow are now only in the `ClassDetail` chunk (662 kB). |
| Unified gate | `npm run verify` | **PASS (exit 0)**: runs typecheck, lint, test and build in sequence |
| Firestore rules | `npm run test:rules` (emulator, `demo-attendify`) | **PASS, 108/108 in 4 files.** Re-run by the orchestrator, independent of the authoring agent. |
| Git safeguards | `npm run test:git-guard` | **PASS, 34/34** (hook blocks push/commit/destructive commands; git hooks block agent commit/push; AI trailers rejected) |
| Functions typecheck | `cd functions && npx tsc --noEmit -p .` | **PASS** (before this session it failed whenever root `node_modules` existed; fixed with `typeRoots`) |
| Dependency audit (prod) | `npm audit --omit=dev` | 19 → **7** (critical 1 → 0, high 12 → 5). The rest are accepted Node-only paths, see the SEC-11 log in the security audit. |
| Timezone robustness | `TZ=America/Los_Angeles` / `TZ=Asia/Kolkata npx vitest run src/lib/date.test.ts` | PASS in both |
| E2E / browser | — | **NOT RUN.** Every screen past `/login` needs Firebase Auth plus role documents. Needs emulator wiring and a Playwright decision (B-06). |
| Manual UI check | — | **NOT RUN.** No safe test accounts. The production guest accounts are not used as fixtures. |
| Functions emulator / deploy | — | **NOT RUN.** Needs the shared-bucket service-account secret. The function is also unused by the client (B-03). |

### Flakiness note
Under heavy parallel load (several agents running suites at once), `ClassDetail.test.tsx` hit Testing Library's default 1 s `findBy` window. Fix: a global `asyncUtilTimeout: 5000` and `testTimeout: 20000` in `src/test/setup.ts` / `vitest.config.ts`. No assertion was weakened, and the file passes 6/6 on its own.

### What is *not* proven
- Rules are tested against the emulator, **not deployed**. Production still runs whatever is in the Firebase console.
- Component tests mock Firebase. The Firestore query shapes (e.g. `documentId() in [...]`) are covered by the rules emulator tests for permission, not by an end-to-end data test.
