# CURRENT SPRINT

Sprint 1 · started 2026-11-22 · goal: P0/P1 security and correctness, plus quality gates.

## Owner actions (highest leverage, can't be done by agents)
1. **B-01**: rotate the guest passwords (especially the guest **admin** and the personal Gmail student account) and decide whether demo logins stay.
2. **B-02**: review `firestore.rules` and `docs/security/firestore-rules.md`, back up the console rules, then deploy with `firebase deploy --only firestore:rules --project attendify-3`. Scrub `password` from existing `teachers/*` docs.
3. Review and commit the working tree (nothing is committed; the agent-written files are not all staged).

## Next agent tasks (READY / BACKLOG, in order)
1. T-045: attendance backfill script for legacy docs without `classId` (dry-run mode first; the owner runs it).
2. T-028: replace `getAllAttendance()` on admin screens with scoped queries.
3. T-029: one batched helper for class, student and teacher link changes (also fixes "new class never appears for its teacher").
4. T-036: single attendance-percentage helper with tests.
5. T-031 → T-032: shared status palette, then theme-token migration.

## Done this sprint
See `plans/COMPLETED.md`.
