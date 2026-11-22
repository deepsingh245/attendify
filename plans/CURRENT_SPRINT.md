# CURRENT SPRINT

Sprint 1 · started 2026-11-22 · branch `fixes/audit-hardening` · goal: P0/P1 security and correctness, plus quality gates.

## Owner actions, in order (agents can't do these)
1. **B-01:** in Firebase Console → Authentication, disable or reset the leaked guest accounts (including the guest **admin**) and the personal Gmail student account.
2. **Review and push:** check the commits on `fixes/audit-hardening`, then `git push -u origin fixes/audit-hardening` and open a PR into `main`.
3. **B-02, migration:** run `GOOGLE_APPLICATION_CREDENTIALS=<sa.json> npm run migrate -- --project attendify-3` (dry run), resolve the report's conflicts in the admin UI, then re-run with `--apply`.
4. **B-02, rules:** back up the console rules, add `"firestore": {"rules": "firestore.rules"}` to `firebase.json`, then `firebase deploy --only firestore:rules --project attendify-3`. Smoke-test each role.
5. Rotate the teacher passwords that were stored in plaintext.

## Next agent tasks (READY / BACKLOG, in order)
1. T-034: confirmation before deleting a face photo, and delete the Storage object too.
2. T-046 (client part): write `markedBy`/`markedAt` on attendance; require them in the rules after the next deploy.
3. T-041: real 404 page; sidebar highlights sub-pages.
4. T-038: `public/_headers` with safe security headers (no CSP yet).
5. T-048: decide how overview pages aggregate attendance (date range vs counters).
6. T-031 → T-032: shared status palette, then theme-token migration (needs visual review).

## Done this sprint
See `plans/COMPLETED.md`.
