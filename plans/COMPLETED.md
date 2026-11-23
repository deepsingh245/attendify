# COMPLETED

## 2026-11-22: audit and fix session (uncommitted working tree on `fixes/23-may`)

### Security
- **T-001:** teacher creation no longer writes the plaintext password to Firestore, no longer signs the admin out, and no longer gives every teacher `teacher123`. The admin now sets a temporary password, the same as for students.
- **T-003:** `firestore.rules` (deny by default; roles from `admins|teachers|students/{uid}`; immutable identity fields; no password fields; attendance writes only by the class's teacher, schema-validated). 108 emulator tests. **Not deployed.**
- **T-005:** sidebar logout now actually signs out of Firebase.
- **T-013:** upload Cloud Function fixed. It used the busboy 0.x API on v1 and crashed every request; it also deadlocked, never sanitised the filename, checked size only via the header, and accepted SVG.
- **T-016:** production dependency audit 19 → 7, no criticals left (react-router 7.18.6, vite 6.4.6, postcss 8.5.33).
- **T-042:** git safeguards. A Claude Code PreToolUse hook, agent-only `pre-commit`/`pre-push` hooks, and a `commit-msg` hook rejecting AI attribution, with a 34-check self-test.

### Correctness
- **T-006:** attendance page uses the signed-in teacher (was hardcoded `T001`).
- **T-007:** attendance days use local `YYYY-MM-DD` keys everywhere (`src/lib/date.ts`). They used to shift a day around midnight in IST and everywhere west of UTC.
- **T-008:** attendance upsert keys on student, class and date. It used to overwrite another class's record. Saving now takes one query and one batch instead of N sequential reads.
- **T-009:** manual attendance lists every student (it used to stop at 10).
- **T-010:** teachers see their classes (the query used to hit a non-existent `id` field).
- **T-011:** profile saves go to the right collection for each role.
- **T-012 / T-026:** a wrong role tile or missing profile signs out cleanly instead of spinning or looping; `/signup` and `/unauthorized` dead ends are removed. Transient errors keep the session.
- **T-017:** 24 hidden type errors fixed; `npm run verify` type-checks.
- **T-018, T-019, T-020, T-035:** save feedback, face matches keyed by id, no infinite loaders, and no stale responses after a route change.

### UX, accessibility and performance
- **T-021 to T-025:** light-theme headings, keyboard-accessible login role cards, a working "Forgot password", aria labels, no nested buttons, and modals that keep input and close correctly.
- **T-027:** route-level code splitting. Main JS 2.23 MB → 943 kB, and face-api/TensorFlow load only on the attendance page.

### Foundations
- **T-043:** Vitest, Testing Library and jsdom; 97 unit and component tests; `npm run verify`.
- Docs: `AGENTS.md`, `CLAUDE.md`, `AI_CONTEXT.md`, `docs/architecture/*`, `docs/audits/*` (5 audits, about 98 findings), `docs/ai/*`, `docs/testing/*`, `docs/security/firestore-rules.md`, `plans/*`.
- Graphify graph built and refreshed (`graphify-out/`, gitignored).
- An independent review of the combined diff found 3 issues. All three are fixed or documented: transient-error sign-out, missing `id` on cached profiles, and `classes.teacherId` drift that blocks the rules deploy.

## 2026-11-22 (later): follow-ups on `fixes/audit-hardening`
- **Branch and commits:** `fixes/audit-hardening` was cut from `origin/main`. The audit work was committed by the owner as 6 logical commits (no AI attribution, not pushed).
- **T-002:** removed every guest login and the hardcoded credentials from `LoginPage`. Rotating the leaked passwords is still the owner's job (B-01).
- **T-029:** teachers now get their classes from `classes.teacherId`, the field the rules trust, instead of the drifting `teacher.classes[]`. Newly created or reassigned classes now appear on the teacher's dashboard. Teacher list and card counts use the derived classes.
- **T-044 / B-07:** students can't change their own face-reference photo (rules, data layer, profile UI).
- **T-045:** `scripts/migrations/` is a dry-run-by-default Admin SDK migration. It backfills `classes.teacherId` and attendance `classId`, re-keys UTC-dated records (opt-in), merges duplicates, and removes `password` fields. It has a JSON report, conflict detection, unit tests and an emulator end-to-end test.
- **Docs:** new `docs/git-workflow.md` (branch hierarchy, PR flow, commit procedure). Updated `AGENTS.md`, `BLOCKERS`, `TASKS`, the rules doc, test strategy and verification results. Repaired the corrupted status legend in `TASKS.md`.

## 2026-11-22 (round 3): follow-ups on `fixes/audit-hardening`
- **T-028 (detail pages):** the class and teacher detail pages read only their own classes' attendance (`getAttendanceForClasses`, chunked `classId in`) instead of the whole collection. The overview pages are T-048 (needs a design choice).
- **T-036:** `src/lib/attendance.ts` is the single attendance-rate helper (Present and Late count as attended). A rate with no records is "no data", so the pages show "—" instead of an invented 0% or 100%.
- **T-047:** logging out from the sidebar or navbar with unsaved attendance changes now asks first (`src/lib/unsavedChanges.ts`).
- **T-023:** every photo file picker is keyboard-reachable with a visible focus ring (edit-student modals, face detection, profile page).

## 2026-11-23: round 4 on `fixes/audit-hardening`
- **T-034:** removing a student's face photo asks for confirmation, then deletes the image file from Storage as well as the reference.
- **T-046 (client part):** attendance writes record who set the status (`markedBy`) and when (`markedAt`). Requiring them in the rules waits for the rules deploy.
- **T-041:** real 404 page; the sidebar highlights the right section on detail pages; breadcrumbs show "Details" instead of raw ids and don't link to pages that don't exist.
- **T-038 (baseline):** `public/_headers` with safe security headers (no full CSP yet).
- **Manual testing:** `docs/testing/manual-test-plan.md`, a per-role browser checklist for every user-visible change on the branch.

## 2026-11-23: public demo logins (T-049)
- Visitors can try Attendify as **Demo Admin / Demo Teacher / Demo Student** in one click. The accounts are **read-only**: enforced by the Firestore rules (`demoAccounts/{uid}` marker) and mirrored in the app with a banner and a friendly notice. The demo teacher can still mark attendance in its own demo classes.
- `npm run demo:setup` creates or resets the accounts, two demo classes, 11 fictional students and 15 days of sample attendance. It is a dry run by default, its password comes from `DEMO_PASSWORD`, and re-running it resets everything visitors changed.
- No credentials in git: the login buttons read `VITE_DEMO_*` build env vars (`.env.example` added).
