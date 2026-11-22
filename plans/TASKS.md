# TASKS — prioritized backlog

Statuses: `BACKLOG → READY → IN_PROGRESS → IN_REVIEW → DONE`, or `BLOCKED` (see `plans/BLOCKERS.md`).
Source IDs refer to `docs/audits/*` (SEC, CQ, PERF, UX, ARCH). "Verify" means `npm run verify` has no new failures, plus the listed tests.
Agents: SEC = Security, BE = Backend/attendance, CQ = Code quality, DS = Design, ORC = orchestrator, QA = QA.

## P0 — Critical
| ID | Title (source) | Files | Deps | Agent | Acceptance criteria / required tests | Status | Evidence |
|---|---|---|---|---|---|---|---|
| T-001 | Teacher passwords stored in plaintext; adding a teacher signs the admin out; every teacher gets `teacher123` (SEC-02, CQ-05) | `teachersUtils.ts`, `TeachersList.tsx` | — | ORC | The profile write has no `password`; the account is created through the secondary app; the admin enters a temporary password. Test: `src/firebase/userCreation.test.ts` | DONE | 4 tests pass; diff reviewed |
| T-002 | Guest credentials (including an **admin** account and a personal Gmail) hardcoded in the bundle (SEC-01) | `LoginPage.tsx` | B-01 | SEC | Decision on the demo accounts, credentials rotated, then guest logins removed or made read-only | DONE (code) | Guest logins and credentials removed from LoginPage; LoginPage.test.tsx asserts no guest entry point. **Rotation of the leaked passwords is still B-01.** |
| T-003 | Version and test Firestore security rules (SEC-03, SEC-06, ARCH-01) | `firestore.rules`, `tests/rules/**` | — | SEC | Least-privilege rules per role; allow and deny tests for every collection pass on the emulator; **not deployed** | DONE (not deployed) | 108/108 emulator tests, re-run by the orchestrator; reviewed; deploy is B-02 (backfill classes.teacherId first) |
| T-004 | Scrub `password` fields already stored in `teachers/*` (SEC-02) | production data | B-02 | user | One-off admin script or console cleanup; rotate the affected passwords | BLOCKED | Production data change |

## P1 — High
| ID | Title (source) | Files | Deps | Agent | Acceptance / tests | Status | Evidence |
|---|---|---|---|---|---|---|---|
| T-005 | Sidebar "Log Out" leaves the Firebase session alive (SEC-08, CQ-08, UX-08) | `AppSidebar.tsx` | — | ORC | Calls the shared `logout()` (`signOut` plus cache clear). Test: `logout.test.ts` | DONE | Test passes |
| T-006 | Attendance page hardcodes teacher `T001`; infinite loader (CQ-01) | `ClassDetail.tsx` | — | BE | Uses the signed-in teacher; error state instead of an endless spinner | DONE | ClassDetail.test.tsx (cached teacher id, error state) |
| T-007 | UTC/local date mismatch shifts attendance days (CQ-03, CQ-04) | `src/lib/date.ts` + callers | — | ORC→BE/CQ | One local-date helper; no `toISOString()`-derived or `new Date("YYYY-MM-DD")` keys left. Test: `date.test.ts` in 3 timezones | DONE | date.test.ts (3 TZs); callers in ClassDetail, AttendanceUtils, AttendanceOverview, student/admin detail pages |
| T-008 | Attendance upsert ignores `classId`; N sequential reads per save (CQ-11, PERF-04) | `AttendanceUtils.ts` | T-007 | BE | Upsert keyed on student+class+date; one query plus one batch. Test: `AttendanceUtils.test.ts` | DONE | AttendanceUtils.test.ts (14): classId match, 1 query per group, single batch |
| T-009 | Manual attendance lists only the first 10 students (CQ-02) | `GenericTable.tsx` | — | BE | All rows render when pagination is off. Test: GenericTable test | DONE | components/shared/GenericTable.test.tsx (3) |
| T-010 | Teachers see no classes (`where('id','in')` on a field that doesn't exist) (CQ-07) | `teachersUtils.ts`, `adminUtils.ts` | — | CQ | Query by `documentId()`, chunked; getters return `id`. Tests | DONE | teachersUtils.test.ts, adminUtils.test.ts (chunked documentId in, ids returned) |
| T-011 | Profile save writes to `teachers` for every role (CQ-06, UX-20) | `ProfilePage.tsx` | — | CQ | Role-correct collection; only editable fields. Test | DONE | adminUtils.test.ts (role→collection, editable fields only); allowed by the rules |
| T-012 | Wrong role tile means an infinite spinner with a live session (CQ-14) | `appRoutes.tsx` | — | CQ | Signs out, shows an error, stops resolving | DONE | appRoutes.test.tsx (missing doc / role mismatch → sign-out; transient error keeps session) |
| T-013 | Upload Cloud Function crashes (busboy v1 API), deadlocks, unsanitised path, header-only size check (SEC-09) | `functions/src/index.ts`, `uploadValidation.ts` | — | ORC | Correct v1 API, streaming, size limit, JPEG/PNG/WebP only, sanitised filename. Tests: `uploadValidation.test.ts`; functions `tsc` clean | DONE (code) | 4 tests; `tsc` exit 0. Token-project mismatch → B-03 |
| T-014 | Storage writes are unauthenticated on the shared `core-sfh` bucket (SEC-05, ARCH-03) | `firebaseStorageUtils.ts` | B-03 | SEC | Storage moved into the auth project, or uploads go through an authenticated function | BLOCKED | Architecture decision |
| T-015 | Account creation depends on public sign-up; self-registered users could create `teachers/{uid}` (SEC-04) | rules, Auth console | T-001, T-003 | SEC | Rules make profile creation admin-only. Disabling public sign-up needs a backend function (B-04) | DONE (code) | addTeacher no longer signs in as the new user; rules make profile creation admin-only; disabling public sign-up is B-04 |
| T-016 | Vulnerable dependencies (SEC-11): react-router 7.6, firebase transitive deps; unused `lodash`/`uuid` | `package.json` | T-003 (owns package.json) | ORC | `npm audit --omit=dev`: no fixable critical/high left within semver; build and tests green | DONE | prod audit 19→7 (critical 0); residual accepted, see SEC-11 log |
| T-017 | 24 TypeScript errors hidden because the build doesn't type-check (CQ-29) | many | T-006…T-012 | ORC/QA | `tsc -b` 0 errors; `npm run verify` type-checks | DONE | tsc -b 0 errors (was 24); verify type-checks |

## P2 — Medium
| ID | Title (source) | Files | Deps | Agent | Acceptance / tests | Status | Evidence |
|---|---|---|---|---|---|---|---|
| T-018 | Attendance save: no success/error feedback; face submit not awaited; stale statuses (CQ-09, CQ-10, UX-09) | `ClassDetail.tsx` | T-008 | BE | Toasts on success and failure; awaited; statuses refreshed | DONE | ClassDetail.test.tsx (success/error toasts, change kept on failure) |
| T-019 | Face matches keyed by name (collisions) (CQ-12) | `face-api.service.ts`, `faceDetection.tsx` | — | BE | Labels are student ids | DONE | face matcher labels are student ids; reviewed end to end |
| T-020 | Student pages spin forever on a missing user or fetch error (CQ-13) | `student/*.tsx`, `AdminTeacherDetail.tsx` | — | CQ | Loading always ends; error/empty states | DONE | StudentPages.test.tsx (10) |
| T-021 | Headings invisible in light theme (UX-01) | list/card components | — | DS | Theme tokens | DONE | theme tokens in 6 components |
| T-022 | Login role cards not keyboard accessible; dead "Forgot password?" (UX-05, UX-06) | `LoginPage.tsx` | — | DS | Buttons; reset email flow. Test | DONE | LoginPage.test.tsx (7) |
| T-023 | Accessible names: icon buttons, file inputs, unlabeled controls, P/A/L toggles (UX-13, UX-15, UX-22, UX-23) | several | — | DS/BE | aria labels, focusable inputs | DONE | aria labels/pressed; all photo pickers keyboard-reachable (sr-only input + visible focus): AddStudentModal, EditStudentModal, TeacherEditStudentModal, faceDetection, ProfilePage. filePickers.a11y.test.tsx (2) |
| T-024 | Nested buttons in teacher class cards (UX-16) | `TeacherOverView.tsx` | — | DS | Menu doesn't navigate | DONE | no nested buttons |
| T-025 | Add-user modal loses input or never closes; Add Class closes early, no validation (CQ-18, CQ-27) | `addUserModal.tsx`, `AddClassModal.tsx` | — | DS | Test for addUserModal | DONE | addUserModal.test.tsx (5) |
| T-026 | `/unauthorized` route missing; fake `/signup` (CQ-28, UX-07) | `PrivateRoute.tsx`, `appRoutes.tsx` | — | CQ | Wrong role goes to role home; `/signup` goes to `/login`. Test | DONE | PrivateRoute.test.tsx (5) |
| T-027 | No code splitting; face-api/TensorFlow in the main bundle (PERF-01, PERF-02, ARCH-06) | `appRoutes.tsx`, `faceDetection.tsx` | T-012, T-019 | ORC | `React.lazy` route groups; main chunk much smaller; build green | DONE | main chunk 2.23 MB→943 kB; face-api only in ClassDetail chunk |
| T-028 | Whole-collection attendance reads on 6 admin screens (PERF-03, ARCH-05) | admin pages | T-003 | BE | Scoped queries | DONE (detail pages) | AdminClassDetail and AdminTeacherDetail read only their classes' attendance via getAttendanceForClasses (chunked classId in). AttendanceUtils.test.ts (+3), AdminTeacherDetail.test.tsx (2). The 4 overview pages still aggregate the whole collection by design; scoping them needs a date-range or counter design (T-048) |
| T-029 | Class, student and teacher links drift (non-atomic read-modify-write) (CQ-16, ARCH-04) | modals, utils | — | BE | One batched helper using `arrayUnion`/`arrayRemove` | DONE | Root cause fixed instead of syncing two copies: teachers read classes by classes.teacherId (getTeacherClasses), so new/reassigned classes appear. teachersUtils.test.ts (13) + rules test for the teacherId query |
| T-030 | E2E tests (login, attendance, admin CRUD) on emulators | new | B-06 | QA | Playwright against emulators with seeded users | BLOCKED | Needs emulator wiring and a dependency decision |
| T-031 | Status colours fail contrast in light mode; palette copied into 9 files (UX-02) | many | — | DS | One shared palette; WCAG AA | BACKLOG | — |
| T-032 | Hardcoded dark surfaces and chart colours (UX-03, UX-04) | about 20 files | T-031 | DS | Theme tokens; chart CSS vars | BACKLOG | — |
| T-033 | Random or placeholder data shown as real; dead buttons (UX-11, UX-14, CQ-19) | admin pages | B-05 | DS | Remove or label | BLOCKED | Product decision |
| T-034 | Face-photo delete: no confirmation, file left in Storage (SEC-10, UX-10, CQ-25) | `AdminStudentDetail.tsx` | T-014 | DS/SEC | Confirm dialog; delete the Storage object | BACKLOG | — |
| T-035 | Stale responses overwrite the current page on route change (CQ-22) | detail pages | — | CQ | Cancelled flag in effects | DONE | ignore-flag effect cleanup in AdminStudentDetail/AdminTeacherDetail |
| T-036 | Attendance % computed about 12 different ways (CQ-23) | many | — | CQ | One helper plus tests | DONE | src/lib/attendance.ts (attendanceRate/averageRate/formatRate, null = no data) used on the detail pages, which now show a dash instead of an invented 0%/100%. Remaining rates already count Present and Late consistently. attendance.test.ts (6) |

## P3 — Low
| ID | Title (source) | Status |
|---|---|---|
| T-037 | Remove dead code and mock data (SignUp, tickets data, Supabase constant, `bulkDataUtils`, unused components) (CQ-20, SEC-14, ARCH-07, UX-31) | BLOCKED (B-05) |
| T-038 | Security headers (CSP, frame-ancestors, nosniff) at the host (SEC-13) | BACKLOG (host config unknown) |
| T-039 | Functions: Node 18 → 22, firebase-functions v2, read secrets in the handler (ARCH-08) | BACKLOG |
| T-040 | Weak seed passwords in the unused `bulkDataUtils` (SEC-12) | BACKLOG (folds into T-037) |
| T-041 | Breadcrumbs show raw ids; placeholder 404; sidebar active state (UX-30) | BACKLOG |
| T-044 | Students can change `profilePictureUrl`, a face-recognition reference (attendance-fraud risk; rules gap 8 in `docs/security/firestore-rules.md`) | DONE: Rules deny student self-change of profilePictureUrl (students.test.ts); pickEditableProfileFields drops it for students (adminUtils.test.ts); ProfilePage hides the upload for students |
| T-045 | Data migration script (dry run first; the owner runs it): (a) backfill `classes.teacherId` from `teacher.classes[]`, which **blocks the rules deploy**; (b) backfill attendance `classId`; (c) re-key legacy attendance written with UTC `toISOString()` dates (users east of UTC, 00:00 to local offset) so the new local-date upsert doesn't create a second record; (d) merge duplicate student/class/date records. Consider deterministic ids `${classId}_${studentId}_${date}`. | DONE (script) — owner runs it: scripts/migrations/{plan,run}.mjs, dry run by default; plan.test.mjs (15) + emulator end-to-end run.emulator.test.mjs (3). Running it on attendify-3 is B-02 |
| T-047 | Sidebar logout while attendance edits are unsaved may skip the unsaved-changes prompt (`await logout()` unmounts ClassDetail before navigation) | DONE: src/lib/unsavedChanges.ts: ClassDetail publishes its unsaved flag, and the sidebar and navbar logouts ask before discarding it. unsavedChanges.test.ts (2), ClassDetail.test.tsx asserts the flag |
| T-048 | Overview pages (AttendanceOverview, ClassList, TeachersList, StudentList) read the whole attendance collection to aggregate. Options: bound by academic-year date range, or maintain per-class/per-student counters (Cloud Function or batched writes) | BACKLOG (P2, needs a design choice) |
| T-046 | Rules hardening follow-ups: require `markedBy`/`markedAt`, enforce `isActive`, narrow teacher reads to own classes (rules gaps 1, 4, 9) | BACKLOG (P2, after deploy) |
| T-042 | Git safeguards (hook, git hooks, self-test) | DONE (34/34 checks) |
| T-043 | Test infrastructure (Vitest, Testing Library, scripts, `verify`) | DONE |
