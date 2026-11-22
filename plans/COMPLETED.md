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
