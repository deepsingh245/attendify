# Verification results

Newest first. Each entry records exactly what was run and what happened. `NOT RUN` entries give the reason.

## 2026-11-23 (later): public demo logins (T-049)
| Gate | Command | Result |
|---|---|---|
| Unified gate | `npm run verify` | **PASS (exit 0)**: typecheck 0 errors, lint 0 errors (same 4 warnings), **177/177 tests in 28 files**, build OK |
| Firestore rules | `npm run test:rules` | **PASS, 127/127** (new `demo.test.ts`, 14: demo admin and student read-only, demo teacher attendance limited to its own classes and demo student ids, markers not client-writable) |
| Demo setup end to end | `npm run test:demo` (Auth + Firestore emulators) | **PASS, 5/5**: dry run writes nothing; refuses a missing or short `DEMO_PASSWORD`; `--apply` creates logins that can really sign in; a re-run resets passwords and visitor attendance and leaves other data alone; stops on an email conflict |
| Migration end to end | `npm run test:migrations` | **PASS, 3/3** |
| Git safeguards | `npm run test:git-guard` | **PASS, 34/34** |
| Security review | `/security-review` | 1 MEDIUM finding (public demo-teacher credentials could add attendance for real students), **fixed** with `isDemoStudentId` in the rules and 2 new rules tests |
| Demo setup on `attendify-3` | — | **NOT RUN**: production change for the owner, after the rules deploy (B-02) |

## 2026-11-23 (round 4): face-photo delete, attendance audit fields, 404/navigation, headers
| Gate | Command | Result |
|---|---|---|
| Unified gate | `npm run verify` | **PASS (exit 0)**: typecheck 0 errors, lint 0 errors (same 4 warnings), **149/149 tests in 23 files**, build OK (main chunk 942 kB; `_headers` copied to `dist/`) |
| Firestore rules | `npm run test:rules` | **PASS, 113/113** (+1: teacher update with `markedBy`/`markedAt`; spoofed `markedBy` denied) |
| Migration end to end | `npm run test:migrations` | **PASS, 3/3** |
| Git safeguards | `npm run test:git-guard` | **PASS, 34/34** |
| Browser / manual | `docs/testing/manual-test-plan.md` | **NOT RUN yet**: handed to the owner (needs real accounts; runs against live data) |
| Response headers on a host | — | **NOT RUN**: `_headers` only applies on Netlify/Cloudflare Pages (plan step H1) |

## 2026-11-22 (round 3): scoped attendance, rate helper, logout guard, pickers
| Gate | Command | Result |
|---|---|---|
| Unified gate | `npm run verify` | **PASS (exit 0)**: typecheck 0 errors, lint 0 errors (4 warnings), **131/131 tests in 20 files**, build OK (main chunk 939 kB) |
| Firestore rules | `npm run test:rules` | **PASS, 112/112** |
| Migration end to end | `npm run test:migrations` | **PASS, 3/3** |
| Git safeguards | `npm run test:git-guard` | **PASS, 34/34** |

## 2026-11-22 (later): follow-up fixes on `fixes/audit-hardening`
Guest logins removed (T-002), teacher classes from `classes.teacherId` (T-029), students can't change their face photo (T-044), data-migration script (T-045).

| Gate | Command | Result |
|---|---|---|
| Unified gate | `npm run verify` | **PASS (exit 0)**: typecheck 0 errors, lint 0 errors (same 4 warnings), **116/116 tests in 16 files**, build OK (main chunk 939 kB) |
| Firestore rules | `npm run test:rules` | **PASS, 112/112** (4 new: teacher `teacherId` query allowed / student denied, student photo change denied / admin allowed) |
| Migration end to end | `npm run test:migrations` (Firestore emulator) | **PASS, 3/3**: dry run writes nothing; `--apply` makes 4 writes and leaves the conflict alone; a re-run plans 0 writes; refuses to run without `--project` |
| Git safeguards | `npm run test:git-guard` | **PASS, 34/34** |
| Credential scan | grep of `src/` for the former guest password and `guestLogin` (pattern deliberately not reproduced here) | no matches (guest *emails* remain only in the `teachersData.ts` mock, without passwords, B-05) |
| Migration on `attendify-3` | — | **NOT RUN.** It's a production data change; the owner runs it (B-02) |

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
