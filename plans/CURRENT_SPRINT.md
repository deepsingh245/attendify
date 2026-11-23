# CURRENT SPRINT

Sprint 1 · started 2026-11-22 · branch `fixes/audit-hardening` · goal: P0/P1 security and correctness, plus quality gates.

## Owner actions, in order (agents can't do these)
1. **B-01:** in Firebase Console → Authentication, disable or reset the leaked guest accounts (including the guest **admin**) and the personal Gmail student account.
2. **Manual test:** work through `docs/testing/manual-test-plan.md` (uses test records on live data), then commit the staged round-4 changes.
3. **Push and PR:** push the local commits on `fixes/audit-hardening` (8+ are not on GitHub yet) and open a PR into `main`.
4. **B-02, migration:** run `GOOGLE_APPLICATION_CREDENTIALS=<sa.json> npm run migrate -- --project attendify-3` (dry run), resolve the report's conflicts in the admin UI, then re-run with `--apply`.
5. **B-02, rules:** back up the console rules, add `"firestore": {"rules": "firestore.rules"}` to `firebase.json`, then `firebase deploy --only firestore:rules --project attendify-3`. Smoke-test each role.
6. Rotate the teacher passwords that were stored in plaintext.
7. **Demo logins (after step 5):** follow `docs/demo-accounts.md`. Run `npm run demo:setup -- --project attendify-3` as a dry run, then with `DEMO_PASSWORD` set and `--apply`. Then set the `VITE_DEMO_*` env vars locally and on the host.

## Next agent tasks (READY / BACKLOG, in order)
1. Fix issues the owner finds during manual testing.
2. T-048: decide how overview pages aggregate attendance (date range vs counters).
3. T-031 → T-032: shared status palette, then theme-token migration (needs visual review).
4. After the rules deploy: the rest of T-046 (require `markedBy`/`markedAt`, enforce `isActive`, narrow teacher reads).
5. Full CSP for T-038 once a deployed preview can be tested.

## Done this sprint
See `plans/COMPLETED.md`.
