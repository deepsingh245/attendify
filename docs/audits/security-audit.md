# Attendify Security Audit

- **Date:** 2026-11-22
- **Branch:** `fixes/23-may` (clean tree at `fbe9249`)
- **Scope:** `src/`, `functions/src/`, `.gitignore`, `firebase.json`, `.firebaserc`, `index.html`, `public/_redirects`, plus `npm audit --omit=dev` in the root and in `functions/`.
- **Method:** read-only source review. No calls were made to either Firebase project. Credential values are redacted as `<redacted>`.

**Status legend**
- **VERIFIED**: the source code alone proves it.
- **UNCONFIRMED**: the real impact depends on Firestore or Storage rules, or on Auth console settings. None of these are in the repo. Where the client code only works if the rules are permissive, the finding says so.

## Summary

| ID | Severity | Status | Title | Primary evidence |
|---|---|---|---|---|
| SEC-01 | Critical | VERIFIED | Admin, teacher and student "guest" passwords are hardcoded in the client bundle | `src/pages/LoginPage.tsx:57-62` |
| SEC-02 | Critical | VERIFIED | Teacher passwords are stored in plaintext in Firestore and share one hardcoded default; students' pages read teacher docs | `src/firebase/teachersUtils.ts:71-83`, `src/features/dashboard/admin/teachers/TeachersList.tsx:85` |
| SEC-03 | Critical | UNCONFIRMED | All authorization happens in the client (role comes from localStorage, no custom claims); no Firestore rules in the repo | `src/appRoutes.tsx:59-75`, `src/guards/PrivateRoute.tsx:24-25`, `firebase.json` |
| SEC-04 | High | UNCONFIRMED (the code requires it) | Account creation runs in the client, so open self-sign-up must be on. `addTeacher` writes `teachers/{uid}` as the new user, so self-registration can grant the teacher role | `src/firebase/firebaseUtils.ts:48-65`, `src/firebase/teachersUtils.ts:67-83` |
| SEC-05 | High | UNCONFIRMED (the code requires it) | Storage uploads are unauthenticated, so the shared `core-sfh` bucket must accept anonymous writes and deletes under `attendify/**` (face photos included) | `src/firebase/firebaseStorageUtils.ts:13-14,17-23,25-50` |
| SEC-06 | High | UNCONFIRMED | Attendance writes have no author or ownership field. Rules cannot tell a teacher's write from a student's self-marking | `src/firebase/AttendanceUtils.ts:88-100`, `src/features/dashboard/teacher/ClassDetail.tsx:66,162` |
| SEC-07 | Medium | VERIFIED (client) / UNCONFIRMED (server) | Data scoping uses localStorage `user.id`/`classes` and route params that a user can edit (IDOR) | `src/lib/utils.ts:15-17`, student pages, `TeacherOverView.tsx:56-78`, `ClassDetail.tsx:38-78`, `ProfilePage.tsx:45,92-107` |
| SEC-08 | Medium | VERIFIED | Sidebar "Log Out" never calls Firebase `signOut`, so the session survives on shared devices | `src/components/layout/AppSidebar.tsx:137-145` |
| SEC-09 | Medium | VERIFIED | The upload Cloud Function is broken and unsafe: busboy v1 signature mismatch, ineffective validation, unsanitized filename, `makePublic`, CORS reflects any origin | `functions/src/index.ts:10,49-68,77,89,94` |
| SEC-10 | Medium | VERIFIED (retention) / UNCONFIRMED (exposure) | Face images (biometric data) live on long-lived token URLs and are never deleted from Storage. face-api fetches any URL found in a student doc | `AdminStudentDetail.tsx:117-141`, `src/services/face-api.service.ts:21,49-50` |
| SEC-11 | Medium | VERIFIED | Vulnerable dependencies (root 3 critical / 13 high; functions 3 critical / 7 high) and an end-of-life Node 18 runtime | `package.json`, `functions/package.json:46,52-53` |
| SEC-12 | Low | VERIFIED | Weak seed passwords hardcoded in the unused bulk-seed module | `src/firebase/bulkDataUtils.ts:64,88` |
| SEC-13 | Low | VERIFIED | No security headers (CSP, frame-ancestors, nosniff); only an SPA rewrite is configured | `public/_redirects:1`, `index.html` |
| SEC-14 | Low | VERIFIED | Leftover third-party data in source: a Supabase signed-URL token (expired), an unused public bucket URL, and names sent to ui-avatars.com | `src/features/dashboard/teacher/teachersData.ts:149`, `src/constants/constants.ts:1`, `src/features/dashboard/admin/tickets/Ticket.tsx:42` |

---

## Findings

### SEC-01: Hardcoded guest credentials for admin, teacher and student (Critical, VERIFIED)

**Evidence:** `src/pages/LoginPage.tsx:57-62`
```ts
const creds = {
  admin:   { email: "guestadmin@arovation.ar",  password: "<redacted>" },
  teacher: { email: "guestteacher@attendify.ar", password: "<redacted>" },
  student: { email: "<personal Gmail address>",  password: "<redacted>" },
  guest:   { email: "guest@attendify.ar",        password: "<redacted>" },
};
```
The "Try as Guest {role}" button (`LoginPage.tsx:324-332`) is shown for every role, admin included.

**Impact:**
- These credentials ship in the production JS bundle, so anyone can sign in to the real `attendify-3` Auth project as an admin.
- With that session, an attacker gets the full admin UI: creating, editing and deleting classes, students and teachers, and uploading face photos. Through the Firestore SDK they get whatever the rules allow that account.
- The "student" guest is a developer's personal Gmail-based Firebase account. Its password is now public. If that password is reused anywhere else, those accounts are exposed too.

**Fix:**
1. Rotate all four passwords now. Disable or delete the guest admin account.
2. Remove the hardcoded credentials from source.
3. If a demo is still needed, run it against a separate demo Firebase project with seeded fake data. Alternatively, mark demo accounts read-only through a custom claim (`demo: true`) and enforce that in the rules.
4. Never offer a guest login for admin.
5. Bundles already built and deployed still contain the old values, so rotation is the real fix.

**Validation:**
- After the change, `grep -rn "password:" src/pages` returns nothing.
- Signing in with the old credentials fails.
- A built `dist/` bundle no longer contains the guest emails.

---

### SEC-02: Teacher passwords stored in plaintext in Firestore, with one shared hardcoded default (Critical, VERIFIED)

**Evidence:**
- `src/firebase/teachersUtils.ts:71`: `const { ...teacherDataWithoutPassword } = teacherData;`. This copies every field, `password` included. `studentUtils.ts:73` correctly writes `{ password: _pw, ...rest }`.
- `teachersUtils.ts:72-83`: the object, still holding `password`, is written with `setDocument(Collections.TEACHERS, uid, newTeacher)`.
- `src/features/dashboard/admin/teachers/TeachersList.tsx:85`: `password: '<redacted>', // Default password`. Every teacher created in the UI gets the same password, and it sits in the bundle.
- Students read teacher docs: `StudentOverview.tsx:43`, `StudentClasses.tsx:49` and `StudentTimetable.tsx:31` all call `getTeacherById(...)`. For those pages to work, the rules must let students read `teachers/{id}`.
- No password-change flow exists: there is no `updatePassword` anywhere in `src`, `resetPassword` is never called, and "Forgot password?" is `href="#"` (`LoginPage.tsx:281-286`).

**Impact:**
- Anyone who knows a teacher's email (shown in the admin UI and in teacher docs) can sign in as that teacher with the default password from the bundle.
- Any student can read their own teacher's plaintext password straight from Firestore.
- Teachers have no way to change the password.

**Fix:**
1. Strip the password before the write: `const { password: _pw, ...rest } = teacherData;`.
2. Run a one-off migration that removes the `password` field from every existing `teachers/*` doc.
3. Stop using a shared default. Either take the password from the admin form, or create the account server-side and send a password-reset email (`generatePasswordResetLink`) so the teacher sets their own.
4. Add a change-password and reset flow to the UI.
5. Force-reset every existing teacher account.

**Validation:**
- Unit-test `addTeacher` with a mocked `setDocument` and assert the payload has no `password` key.
- In the Firestore console, no `teachers` doc has a `password` field.

---

### SEC-03: Authorization is client-side only, with no rules under version control (Critical, UNCONFIRMED)

**Evidence:**
- The role is whatever the user picked on the login page: `LoginPage.tsx:65,91` sets `localStorage.attendify_role`.
- `appRoutes.tsx:59-75` uses that role to choose the collection (`teachers`, `students` or `admins`) to load the profile from.
- `PrivateRoute.tsx:24-25` gates routes on `user.role` from that doc. No custom claims are used anywhere: `getIdTokenResult` and `claims` do not appear in `src` or `functions/src`.
- The repo has no `firestore.rules` or `storage.rules`, and `firebase.json` has no `firestore` or `storage` section, so `firebase deploy` never manages rules. They exist only in the console, unreviewed.
- The data layer is fully generic. `firebaseUtils.ts:78-218` exposes `getCollection`, `setDocument`, `updateDocument`, `deleteDocument` and `batchWrite` for any collection name. Admin pages call `getAllStudents`, `getAllTeachers`, `getAllClasses` and `getAllAttendance` (for example `AttendanceOverview.tsx:39-42`, `StudentList.tsx:36-38`).

**Inferred rule requirements:** for the client code to work as written, the rules must allow at least the following.

| Collection | Who reads | Who writes |
|---|---|---|
| `students` | the student (own doc); teachers (`where classId ==`); admin (whole collection) | admin creates; admin and teacher update (`TeacherEditStudentModal.tsx:84`) |
| `teachers` | the teacher (own doc); **students** (their teacher); admin (whole collection) | **the new user creates their own doc** (SEC-04); the teacher updates their own doc (`ProfilePage.tsx:107`) |
| `classes` | everyone | admin |
| `attendance` | student (`where studentId ==`); teacher (`where classId ==`); admin (whole collection) | teacher (create and update) |
| `admins` | the admin (own doc) | none |

No role data reaches the token, and nothing in the code hints at `get(/admins/$(uid))` checks. The rules are therefore probably `request.auth != null` or looser.

**Impact:** if the rules are `auth != null`, any signed-in user can do all of the following directly through the SDK, without using the UI:
- read every student, teacher, admin and attendance doc
- rewrite any attendance record
- change any doc's `role`
- delete classes

A student is one such user. So is anyone who self-registers (SEC-04) or uses the guest accounts (SEC-01).

**Fix:**
1. Assign roles server-side as custom claims (`role: 'admin' | 'teacher' | 'student'`) through an Admin-SDK function. Read the role from `getIdTokenResult()`, not from localStorage.
2. Add `firestore.rules` to the repo, reference it in `firebase.json`, and deploy it. Minimum rules:
   - `students/{id}`: read if `auth.uid == id`, if admin, or if a teacher of `resource.data.classId`. Write only by admin, or by a teacher limited to an allow-listed set of fields (`affectedKeys().hasOnly([...])`).
   - `teachers/{id}`: read if self or admin. Students should read a public subset stored in a separate doc or collection. Write by admin only, with self-updates limited to the profile fields.
   - `attendance/{id}`: read if `resource.data.studentId == auth.uid`, if admin, or if teacher of `resource.data.classId`. Create and update only by the teacher of `request.resource.data.classId` (see SEC-06).
   - `admins/{id}`: read if self. No client writes.
   - Block changes to `role`, `id` and `createdAt` on every update.
3. Add rules unit tests with `@firebase/rules-unit-testing` and the emulator.

**Validation:**
- Export the deployed rules from the console and diff them against the matrix above.
- Emulator tests: a student cannot `getDocs(collection(db,'students'))`, cannot read another student's attendance, cannot write attendance, and cannot update `role`.

---

### SEC-04: Client-side account creation requires open sign-up and makes the teacher role self-grantable (High, UNCONFIRMED; the code requires it)

**Evidence:**
- `firebaseUtils.ts:48-56`: a secondary app calls `createUserWithEmailAndPassword(secondaryAuth, …)`, used by `addStudent` at `studentUtils.ts:70`. `firebaseUtils.ts:63-65`, `signup()`, calls `createUserWithEmailAndPassword(auth, …)` on the **primary** auth instance. Both are plain client SDK calls, so email/password sign-up must be enabled for everyone holding the public web API key.
- `teachersUtils.ts:67-83`: `addTeacher` calls `signup()` on the primary auth first. That signs the admin out and signs the new teacher in. It then runs `setDocument(Collections.TEACHERS, uid, {...role:'teacher'})` as the new teacher. For this to work, the rules must let a freshly created user create `teachers/{own uid}`.
- `SignUp.tsx` is a stub that only navigates. The self-sign-up path is not intended, yet the backend has to allow it.

**Impact:**
- Anyone can call `createUserWithEmailAndPassword` with the API key from the bundle, then write `teachers/{uid}` with `role:'teacher'`. Selecting "Teacher" at login then gives them the teacher UI and teacher-level data access.
- Even without that write, an anonymous self-registered user is "authenticated", which is enough to reach everything under SEC-03 if the rules are `auth != null`.
- Side effect: adding a teacher replaces the admin's session.

**Fix:**
1. Move account creation (students and teachers) into a callable Cloud Function. It should check `context.auth.token.role == 'admin'`, call `admin.auth().createUser`, set custom claims, and write the profile doc with the Admin SDK.
2. Disable public email/password sign-up. In Identity Platform this is the "Enable create (sign-up)" toggle; alternatively use a `beforeUserCreated` blocking function.
3. Deny client creates on `teachers`, `students` and `admins` in the rules.

**Validation:**
- From a fresh browser context without the app, `createUserWithEmailAndPassword` with the web key fails with `auth/admin-restricted-operation`.
- Emulator rules test: a new user cannot create `teachers/{uid}`.

---

### SEC-05: Unauthenticated Storage writes to a shared bucket, without type or size checks (High, UNCONFIRMED; the code requires it)

**Evidence:**
- `firebaseStorageUtils.ts:13-14`: `initializeApp(firebaseStorageConfig, 'storage-app')` and then `getStorage(...)`. Nothing ever signs in on that app; `getAuth(firebaseStorageApp)` appears nowhere. Every Storage request therefore arrives with `request.auth == null`.
- Uploads at `uploadBytesResumable` (`:27`) and deletes at `deleteObject` (`:50`) can only succeed if the `core-sfh` Storage rules allow unauthenticated writes and deletes under `attendify/**`. The bucket name sits in the bundle as `VITE_FIREBASE_CORE_BUCKET`.
- `.firebaserc` names `core-sfh` as the default and "core" project. It looks like a bucket shared with other apps, so the rule scope matters beyond Attendify.
- Paths are predictable (`:17-23`): `attendify/students/{uid}/profile.jpg`, `attendify/teachers/{uid}/profile.jpg`, `attendify/students/{uid}/faces/face_{ts}.jpg`. `StoragePaths.other(path)` concatenates its input without sanitizing it (currently unused).
- The only file validation anywhere is `accept="image/*"` on the inputs (`AddStudentModal.tsx:124`, `EditStudentModal.tsx:134`, `AdminStudentDetail.tsx:279`, `TeacherEditStudentModal.tsx:126`, `ProfilePage.tsx:178`). Nothing checks size or MIME type. The client sends no `contentType` metadata, so the SDK infers it from the `File`.

**Impact:**
- Anyone on the internet can overwrite any student's profile photo. Those photos are face-recognition references (`face-api.service.ts:49-50`), so this enables impersonation and attendance fraud.
- Anyone can delete face and profile images.
- Anyone can host arbitrary files, including HTML and SVG, on the project's bucket domain, or fill the bucket at the owner's cost.

**Fix:**
1. Sign users in to the Storage app with the same identity. The simplest route is to move Storage into the `attendify-3` project. Otherwise issue a custom token, or upload through the Admin-SDK function after fixing SEC-09.
2. Add `storage.rules` to the repo, scoped to `match /attendify/...` and nothing broader:
   - writes need `request.auth != null` plus a role check (admin for student paths; the owner for their own profile)
   - `request.resource.size < 5 * 1024 * 1024`
   - `request.resource.contentType.matches('image/(jpeg|png|webp)')`
   - deletes are admin-only
3. Also validate type and size in the client for UX.

**Validation:**
- Export and review the current `core-sfh` rules.
- In the emulator, an unauthenticated `uploadBytes` to `attendify/students/x/profile.jpg` is denied, and an authenticated admin upload of a 6 MB file or an `image/svg+xml` file is denied.

---

### SEC-06: Attendance integrity cannot be enforced as the data is modelled (High, UNCONFIRMED)

**Evidence:**
- `AttendanceUtils.ts:97-100` creates records with only `{ studentId, date, status, classId }`. Nothing records who marked them, or when.
- `:88-93` updates an existing record with `{ status }`, looked up by `(studentId, date)` alone.
- `markAttendanceForStudent` (`:59`) leaves out `classId`, and does not normalize `date`.
- `ClassDetail.tsx:66` hardcodes `const teacherId = "T001";`. `:75-78` loads whatever class `:id` is in the URL, and `:162` saves attendance for it. No check confirms the signed-in teacher owns the class.

**Impact:**
- Rules have no stored field to check the writer against.
- A teacher can mark attendance for any class.
- Unless the rules `get()` `classes/{classId}` and compare `teacherId == request.auth.uid`, any authenticated user (a student included) can create or flip their own attendance to `Present` with one `updateDoc` call.

**Fix:**
1. Add `markedBy: request.auth.uid` and `markedAt: serverTimestamp()` to every write.
2. Use deterministic doc IDs (`${classId}_${studentId}_${date}`) so rules can check them and duplicates disappear.
3. Rules:
   - `create`/`update` only if `get(/databases/$(db)/documents/classes/$(request.resource.data.classId)).data.teacherId == request.auth.uid` (or the user is admin)
   - `request.resource.data.markedBy == request.auth.uid`
   - `affectedKeys().hasOnly(['status','markedBy','markedAt'])` on update
4. Replace `"T001"` with the signed-in teacher's uid, and check class ownership in `ClassDetail` and `TeacherClassOverview`.

**Validation:** emulator tests:
- A student cannot create or update attendance.
- A teacher cannot write attendance for a class they do not own.
- `markedBy` spoofing is denied.

---

### SEC-07: Data scoping uses client-editable state and route params (IDOR) (Medium, VERIFIED client-side / UNCONFIRMED server-side)

**Evidence:**
- `appRoutes.tsx:43` writes the whole profile to `localStorage.user`. `lib/utils.ts:15-17` (`getCachedUser`) reads it back without checking it against `auth.currentUser.uid`.
- Student pages query with `cached.id`: `StudentOverview.tsx:29-35`, `StudentAttendance.tsx:28-34`, `StudentClasses.tsx:34-40`, `StudentTimetable.tsx:22-26`, `StudentAttendanceHistory.tsx:37-41`.
- `TeacherOverView.tsx:56-78` takes `cachedUserData.classes` from localStorage and loads students and attendance for every class listed there.
- `/teacher/class/:id` and `/teacher/class/:id/attendance` load any class ID (`TeacherClassOverview.tsx:35-66`, `ClassDetail.tsx:38-78`).
- `ProfilePage.tsx:45,92-97,107` builds the Storage path and the Firestore target from the cached `id`/`role`. It also calls `updateTeacherProfile` (the `teachers` collection) for **every** role, so students and admins update `teachers/{their uid}`.

**Impact:**
- If a user sets `localStorage.user.id` to another uid, or opens another class ID, the client fetches and shows that data.
- Rules are the only barrier, and they are unknown (SEC-03).
- The ProfilePage writes to the wrong collection whenever the doc is missing. Worse, the rules have to allow non-teachers to write to `teachers`.

**Fix:**
1. Always use `auth.currentUser.uid` as the identity. Treat the cached profile as display-only.
2. In teacher views, check `class.teacherId === uid` before rendering or writing.
3. Route ProfilePage writes by verified role to the right collection, and limit the updatable fields in both code and rules.

**Validation:**
- Set `localStorage.user.id` to a different uid and reload `/student/attendance`. With the SEC-03 rules in place, the result is a permission error, not data.
- Open `/teacher/class/<foreign id>`: it shows an access-denied state.

---

### SEC-08: Sidebar logout leaves the Firebase session active (Medium, VERIFIED)

**Evidence:** `src/components/layout/AppSidebar.tsx:137-145`
```ts
localStorage.removeItem('attendify_role');
localStorage.removeItem('user');
window.location.href = '/login';
```
It never calls `signOut`. Compare `Navbar.tsx:36-37`, which calls `logout()` and therefore `signOut(auth)`.

**Impact:**
- After a sidebar logout, the Firebase refresh token stays in IndexedDB.
- On a shared lab or classroom machine, the next person can set `attendify_role` in devtools (or just pick the matching role) and reload. `onAuthStateChanged` then restores the previous user's session, and the SDK stays authenticated for direct Firestore access the whole time.

**Fix:**
- Call `logout()` from `firebaseUtils.ts:71` in the sidebar handler. Navigate only after it resolves.
- Optionally clear the `user` cache in `onAuthStateChanged(null)`.

**Validation:** log out from the sidebar, then run `getAuth().currentUser` in the console. It returns `null`, and reloading with a forged role shows the login page.

---

### SEC-09: The upload Cloud Function is non-functional and unsafe as written (Medium, VERIFIED)

**Evidence:** `functions/src/index.ts`, with `busboy@1.6.0` installed (`functions/node_modules/busboy/package.json`).
- `:49`: `busboy.on('file', (fieldname, file, filename, encoding, mimetype) => …)`. That is the busboy **0.x** signature. In v1 the callback is `(name, stream, info)`, with `info = { filename, encoding, mimeType }`. As written, `filename` receives the `info` object and `mimetype` is `undefined`, so `:62` `mimetype.startsWith('image/')` throws a TypeError on every request. The thrown error crashes the instance.
- `:57`: the size check reads the client-supplied `Content-Length` header (absent with chunked encoding). Nothing sets busboy `limits.fileSize`.
- `:58,63`: the rejection branches send a response but neither drain the stream (`file.resume()`) nor stop the `finish` handler, which then tries to respond again.
- `:62`: the MIME check trusts the client-declared type.
- `:77`: the object path includes the raw client filename: `` attendify/uploads/${userId}/${Date.now()}-${uploadData.filename} ``. Nothing strips `/` or `..`, nor caps the length.
- `:94`: `file.makePublic()` makes every upload world-readable for good.
- `:10`: `cors({ origin: true })` reflects any origin.
- `:89`: `err.message` is returned to the caller.
- `:109`: `req.pipe(busboy)`. In Cloud Functions the body is already buffered, so this needs `busboy.end(req.rawBody)`.
- Token audience: `firebase-admin.ts:17` initializes `mainApp` with the hosting project's default credentials (`.firebaserc` default is `core-sfh`). The client, however, sends an `attendify-3` ID token (`firebaseFunctionUtils.ts:16-17`), so `verifyIdToken` rejects it, or accepts any `core-sfh` user if deployed there.
- `firebaseFunctionUtils.ts:5` reads `VITE_FIREBASE_STORAGE_PROJECT_ID`, which is not defined in either `.env`. `uploadFileWithFunction` has no callers.
- `functions/package.json:46`: `"node": "18"` is an end-of-life runtime.

**Impact:**
- Today the endpoint (if deployed) crashes on every POST.
- If someone "fixes" only the signature, it becomes a public-write endpoint with weak validation, attacker-controlled object names, and permanently public objects in the shared bucket.

**Fix:**
- If it is not needed, delete the function and `firebaseFunctionUtils.ts`.
- Otherwise:
  1. Use the v1 signature `(name, file, info)` and the `info.mimeType` and `info.filename` fields.
  2. Set `Busboy({ headers, limits: { fileSize: 5MB, files: 1 } })` and handle the `'limit'` event.
  3. Call `file.resume()` on rejection.
  4. Check magic bytes, not only the declared MIME type.
  5. Generate the object name server-side (uuid plus extension) and ignore the client filename.
  6. Serve objects with signed URLs instead of `makePublic`.
  7. Restrict CORS to the app's origin(s) and return generic errors.
  8. Verify tokens against `attendify-3` by initializing that app with `projectId: 'attendify-3'`, and check a role claim.
  9. Move to a supported Node runtime (20 or 22).

**Validation:**
- Run the emulator with `curl --form-string`-style multipart posts: a valid JPEG gives 200, a 6 MB file gives 413, a `.html` renamed `.jpg` gives 415, and a filename of `../../x` lands under a server-generated name.
- A request without a token gives 401, and an `attendify-3` token is accepted.

---

### SEC-10: Biometric (face) data handling (Medium, VERIFIED retention / UNCONFIRMED exposure)

**Evidence:**
- `AdminStudentDetail.tsx:117-126` uploads face photos and stores `getDownloadURL` token URLs (`firebaseStorageUtils.ts:38`) in `students/{id}.faceImages`. Those URLs never expire and need no auth.
- `:136-141`: `handleFaceDelete` only removes the URL from the array. The Storage object is never deleted (`deleteStorageFile` exists but is unused).
- `face-api.service.ts:21,49-50` runs `fetch(url)` on any `profilePictureUrl` or `faceImages` entry found in a student doc, in the teacher's browser.

**Impact:**
- Anyone who can read `students` (see SEC-03) can download face images of minors.
- "Deleted" images stay in Storage indefinitely, which is a data-protection and retention problem.
- If a student can write their own `profilePictureUrl`, the teacher's browser fetches an attacker-chosen URL (IP and timing leak) or loads someone else's face as that student's reference.

**Fix:**
1. Delete the Storage object whenever its URL is removed.
2. Keep Storage paths in Firestore, not token URLs, and resolve them through authenticated reads.
3. Restrict reads of `faceImages` to admins and the class teacher, either through rules or by moving the field to an admin-only subcollection.
4. Only fetch URLs on the expected bucket origin.
5. Write down a retention policy.

**Validation:**
- Delete a face photo, then check that the object is gone from the bucket.
- In the emulator, a student cannot read another student's `faceImages`.

---

### SEC-11: Vulnerable dependencies and runtime (Medium, VERIFIED)

`npm audit --omit=dev` was run on 2026-11-22 against the installed `node_modules`.

**Root (24 total: 3 critical, 13 high, 6 moderate, 2 low):**
- Relevant at runtime:
  - `react-router`/`react-router-dom` **7.6.0**: open-redirect/XSS and external-redirect advisories (GHSA-2w69-qvjg-hvjx, GHSA-9jcx-v3wj-wh4m). Exposure is mostly in framework/SSR mode, so impact on this declarative SPA is limited, but the upgrade is cheap.
  - `face-api.js@0.22.2` pulls in old `@tensorflow/tfjs-core` and `node-fetch` (node-only code paths).
- `protobufjs`, `@grpc/grpc-js` and `websocket-driver` (critical/high) come in through `firebase`. Their affected code mostly runs only under Node.
- Build-time only: `vite` 6.4.1 (dev-server file read), `rollup`, `postcss`, `tar`, `picomatch`, `minimatch`, `nanoid`.
- `lodash` and `uuid` are declared but never imported in `src`, so they can be removed.

**functions/ (23 total: 3 critical, 7 high, 12 moderate, 1 low):**
- `firebase-admin@^12` and `firebase-functions@^5` (fixes need major versions 14.x and 7.x).
- Transitive: `protobufjs` (critical), `proxy-addr` (critical), `websocket-driver` (critical), `node-forge` (high, signature verification), `@fastify/busboy`, `body-parser`, `path-to-regexp`, `form-data`.
- Engine is Node 18 (end of life).

**Fix:**
1. Run `npm audit fix` in both packages.
2. Upgrade `react-router-dom` to at least the patched 7.x and `vite` to a patched 6.x or 7.x.
3. Remove `lodash` and `uuid`.
4. In functions, upgrade to `firebase-admin@14` and `firebase-functions@7` and the Node 20/22 runtime (or delete the function per SEC-09).

**Validation:** after upgrading, re-run `npm audit --omit=dev --json` in both folders, then run `npm run build`, `npm --prefix functions run build`, and smoke-test login and attendance.

---

### SEC-12: Weak seed passwords hardcoded (Low, VERIFIED)

**Evidence:** `src/firebase/bulkDataUtils.ts:64` (teachers) and `:88` (students) hardcode `password: '<redacted>'` for every seeded account. `bulkCreateData` is not imported anywhere, so it is dead code. The same goes for `dataIntegrityUtils.ts`, which is not imported either.

**Impact:**
- If the seed was ever run against `attendify-3`, every seeded account shares a guessable password.
- Because `addTeacher` was used, every seeded teacher doc also holds that password (SEC-02).

**Fix:** move seeding to an Admin-SDK script outside `src/` that uses random passwords, or point it at the emulator only. Then find and reset any seeded accounts in production.

**Validation:** no `password:` literals remain in `src/`. Auth console: no accounts on the `@*.attendify.school` seed domains, or all of them have been reset.

---

### SEC-13: No HTTP security headers (Low, VERIFIED)

**Evidence:**
- `public/_redirects:1` (`/* /index.html 200`, Netlify-style) is the only hosting configuration.
- There is no `_headers` file, no `hosting` section in `firebase.json`, and no CSP `<meta>` in `index.html`.

**Impact:**
- No defence-in-depth against XSS (no CSP).
- No clickjacking protection (no `frame-ancestors` or `X-Frame-Options`).
- No `X-Content-Type-Options` or `Referrer-Policy`.

**Fix:** add `public/_headers` (or the host's equivalent). Set:
- a CSP that allows `'self'`, the Firebase, Google API and Storage origins, `blob:` and `data:` for images, and `'wasm-unsafe-eval'` if tfjs needs it
- `frame-ancestors 'none'`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- a `Permissions-Policy` that allows the camera only if it is needed

**Validation:** `curl -I` against the deployed site shows the headers. The app still loads its models from `/models` and still signs in.

---

### SEC-14: Leftover third-party artifacts in source (Low, VERIFIED)

**Evidence:**
- `src/features/dashboard/teacher/teachersData.ts:149` holds a Supabase **signed URL with a JWT token** (its `exp` decodes to 2026-10-30, so it has expired). It is reachable through `ticketsData.ts:1`.
- `src/constants/constants.ts:1` holds `BUCKET_URL` for a public Supabase bucket, and nothing uses it.
- `Ticket.tsx:42` sends `ticket.from` names to `ui-avatars.com`. This is mock data today.

**Impact:** low. These expose a third-party project ID and bucket, and send names to an external service once tickets become real.

**Fix:**
- Delete the mock data and the unused constant.
- Check that the Supabase bucket `attendify_assets` is no longer public, or remove it.
- Generate avatars locally.

**Validation:** `grep -rn "supabase\|token=" src` returns nothing.

---

## Checked, no finding

- **XSS:** there is no `dangerouslySetInnerHTML`, `innerHTML`, `eval` or `new Function` in `src/` outside the shadcn `components/ui`, and no dynamic `href`. `img src` values are only Storage URLs and `data:` previews. Toasts render plain text.
- **Secrets in git:** the root `.env` and `functions/.env` exist locally and are untracked; both `.gitignore` files cover `.env`. `git log -S "AIza"` across all refs finds no committed API key. Firebase web API keys are public by design. Still, restrict both keys (`attendify-3` and `core-sfh`) by HTTP referrer and API in the GCP console. The functions service account is read through `defineSecret`, which is correct.
- **Logging:** `console.log` calls print only IDs and counts (`studentUtils.ts:54,86`, `teachersUtils.ts:85`, `firebaseUtils.ts:217`). No passwords, tokens or profile data are logged. `face-api.service.ts:63,66` logs student names and URLs as warnings, which is minor.
- **Open redirect:** every `Navigate` target is a literal path.

## Recommended order

1. **SEC-01 and SEC-02:** rotate credentials and scrub teacher passwords. This is immediate, independent of the rules work, and has the highest impact.
2. **SEC-03 to SEC-06:** export the deployed rules, then introduce custom claims, server-side user creation, rules in the repo with emulator tests, and the `markedBy` change on attendance.
3. **SEC-05 and SEC-10:** authenticated Storage plus storage rules, and deleting face images for real.
4. **SEC-07 and SEC-08:** client identity from `auth.currentUser`, and the sidebar logout fix.
5. **SEC-09 and SEC-11:** delete or rewrite the function, and upgrade dependencies.
6. **SEC-12 to SEC-14:** cleanup.

## Remediation log

### SEC-11 (2026-11-22)
`npm audit fix` (semver-compatible only) moved react-router-dom to 7.18.6, vite to 6.4.6 and postcss to 8.5.33, plus transitive fixes. Production audit: **19 → 7** findings (critical 1 → 0, high 12 → 5).

Accepted residual risk. npm's only "fix" for these is a downgrade:
- `@grpc/grpc-js` via `firebase` → `@firebase/firestore`. This is the Node gRPC transport. The browser build uses WebChannel and never bundles grpc-js.
- `node-fetch` and `@tensorflow/tfjs-core` (low) via `face-api.js`. Node-only fetch path; in the browser, face-api uses `window.fetch`.

Revisit when firebase 13 or a maintained face-api fork (e.g. `@vladmandic/face-api`) is adopted. `functions/` was not changed (3 critical / 7 high); upgrading firebase-admin 12 → 13 and firebase-functions 5 → 6 is T-039.
