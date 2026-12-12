# Firestore security rules

Task T-003. Addresses SEC-03 (no server-side authorization, no rules in the repo), SEC-04 (self-grantable teacher role), SEC-06 (attendance integrity) and SEC-07 (IDOR through client-editable ids) from `docs/audits/security-audit.md`.

- Rules: [`firestore.rules`](../../firestore.rules)
- Tests: [`tests/rules/`](../../tests/rules/) (emulator only, project `demo-attendify`)
- **Deploy wiring:** `firebase.json` has a top-level `"firestore": {"rules": "firestore.rules"}` section (added 2026-12-12), so `firebase deploy --only firestore:rules --project attendify-3` deploys this file. The data migration was applied to `attendify-3` on 2026-12-12 (20 writes; see the checklist below).

---

## 1. Role model

A user's role is decided by which collection holds a doc whose id equals their auth uid:

| Role | Proof used by the rules |
|---|---|
| admin | `exists(/admins/{uid})` |
| teacher | `exists(/teachers/{uid})` |
| student | `exists(/students/{uid})` |

The client-side `role` field and `localStorage.attendify_role` are never trusted for authorization. Only admins can create `students`/`teachers` docs, and nobody can create `admins` docs from the client. A self-registered Firebase Auth user therefore has no role and can read nothing except their own (empty) `{collection}/{uid}` paths.

---

## 2. Client access patterns (as of branch `fixes/23-may`, working tree of 2026-11-22)

Built from the graphify call graph (`graphify query` over the `src/firebase/*` helpers) and then checked against every call site. Other agents changed `src/` while this work was in progress. The tables reflect the working tree at the time of the last test run, including the new `updateUserProfile`, `getClassesByIds` and the `classId`-keyed attendance upsert.

### Reads

| Role | Collection | Shape | Call site(s) | Allowed? |
|---|---|---|---|---|
| any signed-in | `admins`/`teachers`/`students` | get `{uid}` (role chosen at login) | `appRoutes.tsx` `getAdminById`/`getTeacherById`/`getStudentById` | yes (self get, even when the doc is missing) |
| admin | all four collections | whole collection | `AttendanceOverview`, `ClassList`, `TeachersList`, `StudentList`, `AdminClassDetail`, `AdminTeacherDetail` (`getAllStudents`, `getAllTeachers`, `getAllClasses`, `getAllAttendance`), `dataIntegrityUtils` | yes |
| admin | `students` | `where classId in [...]` | `AdminTeacherDetail` (`getTeacherData` → `getTeacherStudents`) | yes |
| admin | `students`, `classes`, `teachers`, `attendance` | get / `where classId ==` / `where studentId ==` | `AdminClassDetail`, `AdminStudentDetail` | yes |
| teacher | `classes` | whole collection | `TeacherClasses.tsx` (`getAllClasses`) | yes (follow-up F3) |
| teacher | `classes` | `where documentId() in [...]` (`getClassesByIds`), get | `TeacherOverView` (`getTeacherClasses`), `TeacherClassOverview`, `ClassDetail` (`getClassById`) | yes |
| teacher | `students` | `where classId ==`, get | `getStudentsInClass` in `TeacherOverView`, `TeacherClassOverview`, `ClassDetail` | yes (any class, follow-up F3) |
| teacher | `teachers` | get any teacher | `TeacherClasses`, `TeacherClassOverview`, `ClassDetail` (`getTeacherById(cachedUser.id)`) | get yes, list no |
| teacher | `attendance` | `where classId == && date ==` | `getAttendanceForClassOnDate`, `markAttendanceForMultipleStudents` (existence lookup) | yes (any class, follow-up F3) |
| student | `students` | get own | `StudentOverview`, `StudentAttendance`, `StudentClasses`, `StudentTimetable` | yes, own doc only |
| student | `attendance` | `where studentId == uid` | `getAllAttendanceForStudent` in the student pages | yes, own records only |
| student | `classes` | get `classId` and each `classes[]` entry | `StudentOverview`, `StudentTimetable`, `StudentClasses` | yes, enrolled classes only |
| student | `teachers` | get `class.teacherId` | `StudentOverview`, `StudentTimetable`, `StudentClasses` | yes, teacher of `classId` or of `classes[0..2]` only |

No student page reads a whole collection, so students get no `list` access to `students`, `teachers` or `classes`.

### Writes

| Role | Collection | Operation / fields | Call site(s) | Allowed? |
|---|---|---|---|---|
| admin | `students` | create `{uid}` with `role:'student'`, `id:uid` (after `createAuthUser` on the secondary app) | `studentUtils.addStudent` from `AddStudentModal`, `StudentList`, `bulkDataUtils` | yes |
| admin | `students` | update `userName`, `rollNo`, `classId`, `profilePictureUrl`, `faceImages`, `classes`, `updatedAt` | `EditStudentModal`, `AdminStudentDetail`, `AddStudentModal`, `dataIntegrityUtils` | yes (not `role`/`id`/`createdAt`/`password`) |
| admin | `teachers` | create `{uid}` with `role:'teacher'`, `id:uid` | `teachersUtils.addTeacher` from `TeachersList`, `bulkDataUtils` | yes |
| admin | `teachers` | update `classes` | `dataIntegrityUtils` | yes |
| admin | `classes` | create (auto id), update `students`, `className`, `teacherId`, `subject` | `ClassList`, `AdminClassDetail`, `dataIntegrityUtils`, `bulkDataUtils` | yes |
| admin | `attendance` | create | `bulkDataUtils` (seed) | yes, validated |
| teacher | `attendance` | batch `set` new `{studentId, classId, date, status}` (auto id); batch `update {status}` only when the status changed; chunks of 500 | `ClassDetail` → `markAttendanceForMultipleStudents` (manual save and face-recognition submit); `markAttendanceForStudent` now delegates to it | yes, own class only, validated |
| teacher | `students` | update `userName`, `phone`, `profilePictureUrl`, `updatedAt` | `TeacherEditStudentModal` (via `TeacherClassOverview`) | yes, students of own classes only |
| teacher / student / admin | own `teachers` / `students` / `admins` doc | update `phone`, `additionalEmail`, `address`, `updatedAt`, plus `profilePictureUrl` for teachers and admins only | `ProfilePage` → `adminUtils.updateUserProfile(role, uid, ...)` | yes (each within its self-profile allowlist) |
| any | `teachers/{own uid}` when not a teacher | update | old `ProfilePage` → `updateTeacherProfile` path (now replaced) | no |

Not found anywhere in `src/`: a teacher write to their own `classes[].isAttendanceMarkedForToday`. The rules therefore do **not** let teachers change `classes` (see F6).

---

## 3. Rule design

Default deny. Every `match` below lists its operations explicitly. Anything else is rejected.

### `admins/{adminId}`
- `get`: self or admin. `list`: admin.
- `create`, `delete`: never (admins are provisioned in the console or with the Admin SDK).
- `update`: self, only if still an admin. `role`, `id`, `createdAt`, `email`, `isActive` are locked, and a password can't be added.

### `teachers/{teacherId}`
- `get`: self, admin, any teacher, or a student whose `classId` or `classes[0..2]` class has `teacherId == teacherId`.
- `list`: admin only.
- `create`: admin only. Requires `role == 'teacher'` and `id == teacherId`, and no `password` field.
- `update`:
  - Admins may change anything except `role`/`id`/`createdAt`. A password can't be set or changed, but an existing one can be removed.
  - Teachers may change only their own `profilePictureUrl`, `phone`, `address`, `additionalEmail`, `settings`, `lastLogin`, `updatedAt` and `userName`. So `role`, `email`, `id`, `isActive`, `subject`, `classes` and `password` are all locked.
- `delete`: admin.

### `students/{studentId}`
- `get`: self, admin, teacher. `list`: admin, teacher.
- `create`: admin only. Requires `role == 'student'` and `id == studentId`, and no `password` field.
- `update`:
  - admin: anything except identity fields and passwords
  - the teacher of `resource.data.classId` (checked through `classes/{classId}.teacherId`): only `userName`, `phone`, `profilePictureUrl`, `updatedAt`
  - the student on their own doc: only `phone`, `address`, `additionalEmail`, `settings`, `lastLogin`, `updatedAt`. Never `profilePictureUrl` (face-recognition reference, B-07), `role`/`classId`/`classes`/`rollNo`/`isActive`/`faceImages`/`email`.
- `delete`: admin.

### `classes/{classId}`
- `get`: admin, teacher, or a student enrolled in it (`classId` or `classes[]`).
- `list`: admin, teacher.
- `create`/`update`/`delete`: admin.

### `attendance/{recordId}`
- `read`: admin, teacher, or `resource.data.studentId == request.auth.uid`. Student queries must filter on `studentId == uid`, which `getAllAttendanceForStudent` does.
- `create`: admin, or the teacher assigned to `request.resource.data.classId`.
- `update`: admin, or the teacher assigned to the existing record's `classId`. A teacher may only change `status`, `markedBy` and `markedAt`.
- `delete`: admin.
- Validation on every create and update, admins included:
  - The keys must include `studentId`, `classId`, `date` and `status`. The only other keys allowed are the optional `markedBy` and `markedAt`.
  - `status` must be one of `Present`, `Absent`, `Leave`, `Late`.
  - `date` must be a string matching `^[0-9]{4}-[0-9]{2}-[0-9]{2}$`.
  - If present, `markedBy` must equal the caller's uid and `markedAt` must be a timestamp. These fields are optional, so the SEC-06 fix can land without another rules change.

### `demoAccounts/{uid}` and demo logins
- A login is a public demo login when `demoAccounts/{uid}` exists (`isDemo()`). These markers are created only by `scripts/demo/setup.mjs` (Admin SDK). From the client: `get` is allowed for the user's own marker (the app reads it to show the demo banner); `list`, `create`, `update` and `delete` are always denied.
- **Demo logins are read-only:**
  - Every profile, class and attendance write requires `!isDemo()`. Admin writes go through `isWritingAdmin()` (= `isAdmin() && !isDemo()`).
  - The only exception: a demo teacher may create and update attendance for classes whose `teacherId` is its own uid (the demo classes), and only for demo student ids (`isDemoStudentId`: `demo-student` or `demo-student-NNN`), under the normal attendance validation. Without the student-id check, anyone with the public demo credentials could attach records to real students (security review, 2026-11-23). A pattern is used instead of a `get()` per student so that 30-student batch saves stay within the rules' document-access limit.
  - Known gap for non-demo teachers: create checks that the teacher teaches `classId`, but not that `studentId` is enrolled in it. This is an insider-only issue; follow-up T-046.
  - Reads are unchanged, so the demo admin can read everything an admin can. Keep real people's data out of the project while the demo is public.
- Cost: one extra `exists()` on writes.
- Tests: `tests/rules/demo.test.ts`. Setup and operations: `docs/demo-accounts.md`.

### Cost

Each role check is one `exists()`. A student reading a teacher doc costs at most:
- 1 `admins` lookup, 1 `teachers` lookup and 1 `students` lookup
- up to 4 `classes` lookups

That's within the limit of 10 document accesses per single-document request. Firestore bills these lookups as reads.

---

## 4. Running the tests

Requires Java 11+ (Java 22 works) and the dev dependencies (`@firebase/rules-unit-testing@^5`, `firebase-tools@15.37.0`).

```bash
npm run test:rules
```

This runs `firebase emulators:exec --only firestore --project demo-attendify "vitest run -c vitest.rules.config.ts"`:
- The `demo-` project id means the emulator never contacts a real Firebase project, and no login is needed.
- The emulator listens on port 8080 (`firebase.json` → `emulators.firestore.port`).
- The tests load `firestore.rules` straight from disk through `initializeTestEnvironment`, so they don't depend on a `firestore` section in `firebase.json`.
- `npm test` (the unit tests) does not pick up `tests/rules/**`.

Test files:
- `tests/rules/students.test.ts`
- `tests/rules/teachers.test.ts`
- `tests/rules/admins-classes.test.ts`
- `tests/rules/attendance.test.ts`

Shared seed data lives in `tests/rules/helpers.ts`.

The result of the last run is in section 7.

---

## 5. Deploy checklist (for the repo owner; agents must not deploy)

1. **Review** `firestore.rules` and this document. In particular, confirm the known gaps in section 6 are acceptable.
2. **Fix data first**, or teachers will hit permission errors on legacy data: Run the migration script (`npm run migrate -- --project attendify-3`, dry run first, then `--apply`). It handles every item below and reports the conflicts it can't resolve safely.
   - Backfill `classId` on attendance records that lack it (F4).
   - **Blocking:** make sure every class teachers use has `teacherId` set to the teacher's auth uid. The app links teachers to classes through `teachers/{uid}.classes[]`, but the rules authorise attendance writes through `classes/{id}.teacherId`, which teachers can't edit, so the rules deliberately trust that field. The two can disagree today. `bulkDataUtils` never persists `teacherId` (it only sets it on a local object), and `AddClassModal`/`AdminClassDetail` set `teacherId` without updating `teacher.classes`. Any class missing `teacherId` will reject that teacher's attendance saves with permission-denied. `dataIntegrityUtils` only *reports* this; backfill `teacherId` from `teacher.classes[]` before deploying (independent review finding, 2026-11-22; ongoing drift is T-029).
   - Make sure every student has `classId` (and `classes[]`) set.
   - Scrub `password` fields from existing `teachers` docs (F8).
3. **Back up the current console rules:** Firebase console → Firestore → Rules, then copy them somewhere, so you can roll back.
4. Run `npm run test:rules` and confirm everything passes.
5. **Wire the file into `firebase.json`** (done 2026-12-12) with a top-level section:
   ```json
   "firestore": { "rules": "firestore.rules" }
   ```
6. **Deploy only the rules, to the Firestore project (`attendify-3`), not `core-sfh`:**
   ```bash
   firebase deploy --only firestore:rules --project attendify-3
   ```
   `.firebaserc` defaults to `core-sfh`, so always pass `--project` explicitly.
7. **Smoke-test** each role in the real app:
   - admin: dashboards, add a student and a teacher
   - teacher: class overview, mark attendance manually and with face recognition, edit a student
   - student: overview, attendance, classes, timetable
   
   Watch the browser console for `permission-denied`.
8. Optionally, try the rules in the console's Rules Playground first, or deploy them during a quiet period.
9. **Only now** set up and publish the demo logins (`docs/demo-accounts.md`): before this deploy, nothing on the server keeps them read-only.

---

## 6. Known gaps and follow-ups for `src/` owners

These are app access patterns the rules deliberately do **not** allow, or allow more broadly than ideal.

| ID | Area | Issue | Effect under these rules | Follow-up in `src/` |
|---|---|---|---|---|
| F1 | `ProfilePage.tsx` | **Resolved in the working tree:** `updateUserProfile` now writes the role's own collection with only `phone`/`additionalEmail`/`address`/`profilePictureUrl`/`updatedAt`. It still picks the collection from the cached `role`, which isn't verified. | Allowed for each role. A wrong cached role makes the write hit a doc that doesn't exist, which is denied (or not-found). | Use the verified role (the collection the profile was loaded from), not the localStorage value. |
| F2 | `ClassDetail.tsx` | **Resolved in the working tree:** the hardcoded `"T001"` is replaced by `getCachedUser()?.id`. That value is still client-editable, but the rules don't depend on it. | Display only. Writes are checked against `classes/{id}.teacherId == auth.uid`. | Prefer `auth.currentUser.uid` (SEC-07). |
| F3 | Teacher reads | Teachers can read **all** students, classes and attendance (and get any teacher doc). `TeacherClasses.tsx` lists every class and `TeacherClassOverview` opens any class id. | Reads work for any class. Writes (attendance, student edits) are limited to classes where `classes/{id}.teacherId == uid`. | Narrow the UI to the teacher's own classes. Then tighten the rules so teacher `list` on `students`/`attendance` requires `teachesClass(resource.data.classId)`, and drop `list` on `classes` (use `where teacherId == uid`). |
| F4 | Legacy attendance | Old records may lack `classId`. The working tree's upsert now looks records up by `(classId, date)` and always writes `classId`, so it never updates a legacy record. It creates a new one instead, which leaves a duplicate. | Teachers can't update legacy records without `classId` (tested). Saves no longer fail because of them, but duplicates appear. A batch that includes a record from a class the teacher doesn't own is rejected as a whole. | Backfill `classId` with an admin script. Use deterministic ids `${classId}_${studentId}_${date}` (SEC-06) so rules can check the id and duplicates go away. |
| F5 | `markedBy`/`markedAt` | Rules accept these but do not yet *require* them | Attendance has no author trail yet | After the client writes `markedBy: uid, markedAt: serverTimestamp()`, make them required in `validAttendance`. |
| F6 | `teachers.classes[]` | The brief mentions teachers updating `classes[].isAttendanceMarkedForToday`. No such write exists in `src/`. | Teachers **cannot** change their own `classes` array, which would otherwise let them claim classes in their UI. | If the flag is needed, store it outside the teacher doc, e.g. derive it from attendance or keep it on `classes/{id}`, written by the class's teacher with a narrow rule. |
| F7 | Student → teacher visibility | Students can read the teacher of `classId` and of the first three `classes[]` entries only | A student enrolled in more than three extra classes won't see those teachers in `StudentClasses` (the UI assigns one class today) | Store a public teacher subset (name, subject, photo) on the class doc, then drop student reads of `teachers` entirely. |
| F8 | Legacy passwords | Teacher docs created by the old `addTeacher` contain plaintext `password` fields. Rules block new or changed passwords and allow removal, but **cannot remove existing ones**. Admins and teachers can still read those docs, and students can read their own class teacher's doc. | Existing passwords remain exposed to anyone who can read the doc | Run a one-off Admin SDK script to `FieldValue.delete()` `password` from every `teachers` and `students` doc, then rotate those passwords. |
| F9 | Student `profilePictureUrl` | **Resolved 2026-11-22 (B-07):** students can no longer change their own photo. The rules exclude it from the student self-update fields, `pickEditableProfileFields` drops it for students, and `ProfilePage` hides the upload. | Admins and teachers of the class still can. | — |
| F10 | `isActive` | Rules do not check `isActive`. A deactivated user keeps their access until their profile doc is deleted or their Auth account is disabled. | | Disable the Auth account on deactivation, or add `isActive != false` to the role helpers. |
| F11 | Role from collection, not claims | Rules work without custom claims, at the cost of `exists()` reads | | Optionally move to custom claims set by an admin Cloud Function (SEC-03 fix 1), then replace `exists()` with `request.auth.token.role`. |
| F12 | Account creation | Admin-created users still require public email/password sign-up (SEC-04). A self-registered user has no role and is denied everything except reads of their own empty `{collection}/{uid}` paths. | Contained | Move user creation to an Admin SDK callable and disable public sign-up. |

### Not covered by these rules
- **Firebase Storage** lives in a separate project (`core-sfh`) and is accessed **unauthenticated** (SEC-05). Firestore rules do nothing for it. Face and profile images stay writable and deletable by anyone until Storage moves into `attendify-3` (or gets authenticated) and gets its own `storage.rules`.
- **Cloud Functions** (`functions/`) use the Admin SDK, which bypasses these rules (SEC-09).
- **Guest credentials** shipped in the bundle (SEC-01) still give real admin, teacher and student sessions. The rules limit each role correctly, but the guest admin is still a full admin.

---

## 7. Test results

Last run: 2026-11-22, Windows 11, Node 24.13.0, Java 22, firebase-tools 15.37.0, `@firebase/rules-unit-testing` 5.0.2, Firestore emulator on port 8080.

```
npm run test:rules
 ✓ tests/rules/students.test.ts        (35 tests)
 ✓ tests/rules/attendance.test.ts      (27 tests)
 ✓ tests/rules/teachers.test.ts        (27 tests)
 ✓ tests/rules/admins-classes.test.ts  (23 tests)
 Test Files  4 passed (4)
      Tests  112 passed (112)
```

The `PERMISSION_DENIED` lines that the Firestore SDK prints to stderr during the run are expected. They come from the `assertFails` cases.
