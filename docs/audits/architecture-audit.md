# Architecture audit

2026-11-22, by the orchestrator, using Graphify (`god-nodes`, `affected`) and source review. The architecture is a reasonable fit for the product's size. These findings are about **trust placement and data consistency**, not structure, and no rewrite is recommended.

| ID | Severity | Finding | Recommendation |
|---|---|---|---|
| ARCH-01 | High | **All authorization lives in the browser.** Route guards, role choice and data scoping run client-side, and there are no rules in version control. Every page calls the Firestore SDK directly, so the rules are the only server-side control. | Version and test `firestore.rules` (T-003). Treat UI guards as UX only. |
| ARCH-02 | High | **Role identity comes from localStorage.** `appRoutes.tsx` picks the collection from `attendify_role`, and about 10 pages trust `localStorage.user` (`graphify affected getCachedUser` lists 9 pages plus the sidebar and navbar). Wrong-role logins hang (CQ-14), and IDs can be tampered with on the client (SEC-07). | Short term: resolve the role by probing `admins|teachers|students/{uid}` instead of trusting the tile. Longer term: custom claims set by an Admin SDK function (needs a backend decision, B-04). |
| ARCH-03 | Medium | **Split Firebase projects.** Auth and Firestore are on `attendify-3`, while Storage is on `core-sfh`, which is shared and never signed in. That forces anonymous writes to a shared bucket. The only server code (the upload function) checks tokens against the wrong project. | Decide on a single project for Storage, or route uploads through an authenticated function (B-03). |
| ARCH-04 | Medium | **Relationships are denormalised and updated non-atomically.** `class.students[]`, `student.classes[]` / `student.classId` and `teacher.classes[]` are written by separate read-modify-write calls from several modals, so they drift (CQ-16). | Use `writeBatch`/`runTransaction` with `arrayUnion`/`arrayRemove` for link changes, all in one helper. |
| ARCH-05 | Medium | **The generic data layer encourages whole-collection reads.** `getCollection` and `getAllAttendance` are used on 6+ screens (PERF-03), with no pagination and no indexes in the repo. Cost and latency grow linearly with school size. | Query by class, student or date range. Add `firestore.indexes.json` when composite queries are introduced. |
| ARCH-06 | Medium | **Single 2.2 MB bundle.** Every route plus face-api/TensorFlow is loaded eagerly (PERF-01/02). | `React.lazy` per role route group, and a dynamic `import()` of face-api inside the attendance page. |
| ARCH-07 | Low | **Mock data and dead features ship with real ones.** Tickets, `teachersData`, `SignUp`, the Supabase constant and `bulkDataUtils`. They mix demo and real behaviour (UX-11, CQ-19/20). | Delete or quarantine them behind an explicit demo flag (needs owner decision, B-05). |
| ARCH-08 | Low | **Functions package is out of date.** Node 18 engine (end of life), firebase-functions 5, and the secret is read at module load (`firebase-admin.ts`), which fails during deploy analysis. | Upgrade to Node 20/22 and v2 functions, and read secrets inside the handler, when the function is actually needed. |

## Strengths to keep
- A clear feature-folder layout per role. shadcn/ui primitives are isolated in `components/ui`.
- Firebase access is centralised in `src/firebase/*Utils.ts`, which makes rules derivation and mocking straightforward.
- Users are created through a secondary Auth app so the admin session is kept, a good pattern now used for teachers too.
- `AGENT.md` is an unusually good orientation doc.
