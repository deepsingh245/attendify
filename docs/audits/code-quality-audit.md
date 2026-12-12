# Code Quality Audit — Attendify

- **Scope:** `src/` (features, firebase utils, services, hooks, layout, pages, shared components). `src/components/ui` (shadcn) was not reviewed except where app code depends on it.
- **Branch:** `fixes/23-may` (clean tree at start of audit)
- **Mode:** read-only review. No source files were changed.
- **Date:** 2026-11-22

## Tooling results

| Tool | Command | Result |
|---|---|---|
| TypeScript | `npx tsc -p tsconfig.app.json --noEmit` | **RAN, after the `npm ci` finished: 24 errors.** By code: 14×TS2322, 6×TS6133, 2×TS2345, 1×TS2741, 1×TS2769. See CQ-29. |
| ESLint | `npx eslint .` | **RAN: 11 errors, 4 warnings.** 7× `no-explicit-any` (`AttendanceOverview.tsx:29,30`, `ticketsData.ts:40,41` ×4, `StudentList.tsx:122`). 4× `no-unused-vars` (`AttendanceOverview.tsx:3`, `ClassList.tsx:3`, `TeacherProfileCard.tsx:7`, `dataIntegrityUtils.ts:38`). 4 warnings for `react-refresh/only-export-components` (`theme-provider.tsx:21` and shadcn `badge`, `button`, `sidebar`). No `react-hooks` findings were reported. |

Lint is mostly quiet only because of suppressions: a file-wide `eslint-disable no-explicit-any` in `user.interface.ts:1` and `teachersUtils.ts:1`, and an inline `exhaustive-deps` disable in `addUserModal.tsx:67`. `npm run build` runs `vite build` with no `tsc` step, so the type errors below do not block production builds.

## Summary

| ID | Sev | Bug? | Title | Primary location |
|---|---|---|---|---|
| CQ-01 | High | **Bug** | Attendance page hardcodes teacher `"T001"` and shows a loader forever if that doc is missing | `teacher/ClassDetail.tsx:66,270-272` |
| CQ-02 | High | **Bug** | Manual-attendance table shows only the first 10 students and has no pager | `ClassDetail.tsx:340-345`, `GenericTable.tsx:33,43-46` |
| CQ-03 | High | **Bug** | Attendance dates written as UTC (`toISOString`) but read as local `en-CA` | `ClassDetail.tsx:46`, `AttendanceUtils.ts:24`, `AttendanceOverview.tsx:63` |
| CQ-04 | High | **Bug** | `new Date('YYYY-MM-DD')` is parsed as UTC, so month, day and weekday shift by one in UTC− timezones | student pages, `AdminStudentDetail.tsx:63,83,146`, `AttendanceUtils.ts:35,46` |
| CQ-05 | High | **Bug** | `addTeacher` signs the admin out (primary-auth `signup`) and stores the plaintext password in Firestore | `firebase/teachersUtils.ts:67,71` |
| CQ-06 | High | **Bug** | Profile save always writes to the `teachers` collection, so it fails for admins and students | `features/profile/ProfilePage.tsx:107` |
| CQ-07 | High | **Bug** | Class docs have no `id` field, yet `getTeacherClasses` queries `where('id','in',…)`, so teachers see no classes | `teachersUtils.ts:27-29,53-56`, `adminUtils.ts:38` |
| CQ-08 | High | **Bug** | Sidebar "Log Out" never calls Firebase `signOut`, so the session stays alive | `components/layout/AppSidebar.tsx:135-145` |
| CQ-09 | Medium | **Bug** | Face-recognition "Confirm & Submit" is fire-and-forget: no await, no error handling, no feedback | `ClassDetail.tsx:403-411` |
| CQ-10 | Medium | **Bug** | After a manual save the UI goes back to the old statuses; save errors are swallowed | `ClassDetail.tsx:85-91,152-170` |
| CQ-11 | Medium | **Bug** | The attendance upsert ignores `classId`, so marking one class overwrites another class's record | `AttendanceUtils.ts:80-83,47-59` |
| CQ-12 | Medium | **Bug** | Face labels are keyed by display name (duplicate names collide); `faceImages` are never passed to recognition | `face-api.service.ts:40-42,71`, `ClassDetail.tsx:377` |
| CQ-13 | Medium | **Bug** | Infinite loader when there is no cached user or no teacher; no error states | student pages, `AdminTeacherDetail.tsx:228` |
| CQ-14 | Medium | **Bug** | Login with a mismatched or "guest" role spins forever with an open Firebase session | `appRoutes.tsx:63-77`, `LoginPage.tsx:53-99,226` |
| CQ-15 | Medium | **Bug** | `getTeacherStudents` filters on a field that does not exist (`teacherId`), so the count is always 0 | `teachersUtils.ts:39-44` |
| CQ-16 | Medium | **Bug** | Denormalized relations (class↔student↔teacher) drift: read-modify-write and missing updates | `AdminClassDetail.tsx:85-105`, `StudentList.tsx:109`, `EditStudentModal.tsx` |
| CQ-17 | Medium | Latent | Fetch helpers return `[]` on failure; the integrity tool would then wipe every `class.students` | `studentUtils.ts:28-31`, `dataIntegrityUtils.ts:85-93` |
| CQ-18 | Medium | **Bug** | `AddUserModal` wipes input whenever the parent re-renders and never closes in uncontrolled mode | `components/modals/addUserModal.tsx:61-68,88` |
| CQ-19 | Medium | — | Fake or random data shown as real metrics; buttons with no handler | `AttendanceOverview.tsx`, `ClassList.tsx`, `StudentList.tsx`, `AdminTeacherDetail.tsx` |
| CQ-20 | Medium | — | Dead code and mock data shipped (simulated SignUp, tickets mock, Supabase constant, unused utils) | various |
| CQ-21 | Medium | — | Type safety: `[key: string]: any` on every user type, unsafe casts, `as T` without `id` | `firebase/interfaces/user.interface.ts:39,67,94,112` |
| CQ-22 | Medium | **Bug** | Race conditions on route-param change: no cancellation in data effects | `AdminStudentDetail.tsx:30-52` and others |
| CQ-23 | Low | — | Attendance % logic duplicated about 12 times with inconsistent semantics | many |
| CQ-24 | Low | — | Components defined inside components; derived state stored via effects; side effects inside state updaters | `appRoutes.tsx:98`, `ClassDetail.tsx:95-128,179,198,211` |
| CQ-25 | Low | **Bug** | Face-photo delete has no error handling and leaves Storage orphans; timers in face upload are not cleared | `AdminStudentDetail.tsx:136-142`, `faceDetection.tsx:189-203` |
| CQ-26 | Low | **Bug** | Admin student month filter ignores the year | `AdminStudentDetail.tsx:144-151` |
| CQ-27 | Low | **Bug** | `AddClassModal`: no validation, `room` discarded, closes before the async submit finishes | `admin/classes/AddClassModal.tsx:22-25` |
| CQ-28 | Low | — | `PrivateRoute` redirects to an undefined `/unauthorized` route | `guards/PrivateRoute.tsx:25` |
| CQ-29 | Medium | **Bug** | The project does not type-check (24 `tsc` errors), and the build skips `tsc`; this hides dropped props and wrong query types | `AdminTeacherDetail.tsx:42,98-101`, `firebaseUtils.ts:148`, `package.json` build script |

---

## Findings

### CQ-01 — Attendance page hardcodes teacher "T001" and can show a loader forever (High, bug)
- **Evidence:** `src/features/dashboard/teacher/ClassDetail.tsx:66` has `const teacherId = "T001";`. Lines 72-73 fetch `getTeacherById(teacherId)`, and lines 270-272 do `if (!teacher) { return <GlobalLoader show message="Fetching class details..." />; }`.
- **Impact:** Only a demo document `teachers/T001` lets `/teacher/class/:id/attendance` render. Real teachers have UID document IDs. If `T001` does not exist, the page shows the full-screen loader forever, and the main feature of the app (marking attendance) is blocked. The `teacher` state is not used for anything else.
- **Fix:** Remove the hardcoded ID and use `getCachedUser()?.id`, or drop the teacher fetch, since nothing on the page uses it. Gate rendering on a real `loading` flag set in `finally`, not on `!teacher`.
- **Validate:** Log in as a teacher with no `T001` document, open a class, and click Mark Attendance. The page should render.

### CQ-02 — Manual-attendance table hides every student after the 10th (High, bug)
- **Evidence:** `ClassDetail.tsx:340-345` renders `<GenericTable columns={columns} data={tableRows} showPagination={false} className="max-h-[400px]" />`. `GenericTable.tsx:33` defaults to `pageSize = 10`, and lines 43-46 always slice with `data.slice(start, start + pageSize)`.
- **Impact:** Turning pagination off hides the pager but still slices to 10 rows. Students 11 and later cannot be marked manually. The bulk seed creates 20 students per class.
- **Fix:** In `GenericTable`, skip slicing when `showPagination` is false (`const paged = showPagination ? data.slice(...) : data`). Alternatively, pass `pageSize={tableRows.length || 1}` from ClassDetail.
- **Validate:** Open a class with more than 10 students. All rows should render and be markable.

### CQ-03 — Attendance date written as UTC but read as local (High, bug)
- **Evidence:**
  - Write and row-match key: `ClassDetail.tsx:46` `new Date().toISOString().slice(0, 10)` (UTC), used at lines 115-116, 178, 196 and 406.
  - Read key: `AttendanceUtils.ts:24` `new Date(date).toLocaleDateString('en-CA')` (local).
  - Admin "today": `AttendanceOverview.tsx:63` `new Date().toISOString().split('T')[0]` (UTC).
  - Seed: `bulkDataUtils.ts:111` (UTC).
- **Impact:** Whenever local and UTC dates differ (IST 00:00–05:29, or any UTC− zone in the evening), records are saved under the wrong day. Today's query then misses them, the table shows "Not marked" while the stat cards count them, and the admin "Present Today" is wrong. AGENT.md says `en-CA` local is the contract.
- **Fix:** Add one helper, `toDateKey(d = new Date()) => d.toLocaleDateString('en-CA')` (or build it from `getFullYear/getMonth/getDate`), in `src/lib/date.ts`, and use it at every place listed above.
- **Validate:** Set the OS timezone to `America/Los_Angeles`, mark attendance after 17:00, then reload. The records should show as today. Repeat with IST at 01:00.

### CQ-04 — `new Date('YYYY-MM-DD')` parsed as UTC shifts the month, day and weekday (High, bug)
- **Evidence:**
  - `StudentAttendance.tsx` (thisMonth filter, chart, day list): `const d = new Date(r.date); return d.getMonth() === currentMonth`
  - `StudentOverview.tsx:123`, `StudentAttendanceHistory.tsx:304,317,387`
  - `AdminStudentDetail.tsx:63,83,146`
  - `AdminTeacherDetail.tsx:251`
  - `AttendanceUtils.ts:35,46`: `new Date(date).toLocaleDateString('en-CA')` on a `YYYY-MM-DD` string.
- **Impact:** ECMAScript parses date-only ISO strings as UTC midnight. In any UTC− timezone, `2026-11-01` becomes Oct 31 locally. Records land in the wrong month and show the wrong weekday and day number, and `getAttendanceForStudentOnDate` and `markAttendanceForStudent` query the previous day.
- **Fix:** Add `parseDateKey(s) => { const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d); }` and use it in place of `new Date(r.date)`. In `AttendanceUtils`, pass date keys through unchanged.
- **Validate:** Run a unit test with `TZ=America/New_York` checking that `parseDateKey('2026-11-01').getMonth() === 10`. Check the student monthly views in that timezone.

### CQ-05 — `addTeacher` signs the admin out and persists the plaintext password (High, bug)
- **Evidence:** `src/firebase/teachersUtils.ts:67` `const userCredential = await signup(teacherData.email, teacherData.password);` uses the primary `auth` (`firebaseUtils.ts:63-65`). Line 71, `const { ...teacherDataWithoutPassword } = teacherData;`, removes nothing. Caller: `TeachersList.tsx:85` `password: 'teacher123', // Default password`.
- **Impact:**
  1. `createUserWithEmailAndPassword` on the primary auth switches the current session to the new teacher. `onAuthStateChanged` then runs with role `admin` and calls `getAdminById(newTeacherUid)`, which returns undefined, so the admin is logged out. This is the same bug already fixed for students via `createAuthUser` (`firebaseUtils.ts:51-56`).
  2. `password: 'teacher123'` is written into `teachers/{uid}` in plaintext.
  3. Every teacher gets the same default password.
- **Fix:** Use `createAuthUser` as `addStudent` does, and destructure `const { password: _pw, ...rest } = teacherData`. Remove the hardcoded default and collect a password in the modal, or send a reset email (`resetPassword` exists but is unused).
- **Validate:** As admin, add a teacher. The admin should stay logged in, and the Firestore teacher doc should have no `password` field. Then delete the `password` field from existing teacher docs.

### CQ-06 — Profile save fails for admins and students (High, bug)
- **Evidence:** `src/features/profile/ProfilePage.tsx:107` `await updateTeacherProfile(currentUser.id, updatedData as Partial<Teacher>);` runs for every role. `updateTeacherProfile` calls `updateDocument(Collections.TEACHERS, …)` (`teachersUtils.ts:108`).
- **Impact:** For admins and students, `updateDoc` on `teachers/{id}` throws "No document to update", so the user always sees "Error saving profile". If a profile photo was chosen, it has already been uploaded, leaving an orphaned file. Even on success, the localStorage `user` cache is not refreshed, so the old data comes back after navigation.
- **Fix:** Choose the collection by `currentUser.role` (`ADMINS`, `TEACHERS` or `STUDENTS`), or add a `updateUserProfile(role, id, data)` helper. After saving, update localStorage `user` and the local state.
- **Validate:** Save a phone number as each role. It should succeed and persist after reload.

### CQ-07 — Teacher dashboard cannot find classes: no `id` field, and the query uses `where('id','in')` (High, bug)
- **Evidence:**
  - `adminUtils.ts:36-38`: `addClass(classData: Omit<Class,'id'>)` then `addDocument(...)`, so no `id` field is stored.
  - `teachersUtils.ts:27-29` `buildQuery(Collections.CLASSES, [{ field: 'id', op: 'in', value: classIds }])`
  - `teachersUtils.ts:53-56` `return classDoc.data() as Class | null;` (no `id`)
- **Impact:** For classes created via `addClass` (the ClassList UI and the bulk seed), the teacher dashboard query returns nothing. Even where it does match, the returned objects lack `id` unless one was stored manually, so `getStudentsInClass(undefined)` fails, links go to `/teacher/class/undefined`, and `cls.id` badges are blank (`AdminClassDetail.tsx:150`, `StudentClasses.tsx:89`). The `in` operator is also capped at 30 values. Separately, `addClass` and `handleEditClass` never add the class to `teacher.classes`, so a newly assigned teacher never sees it.
- **Fix:**
  - Query with `where(documentId(), 'in', chunk)` in chunks of 30, and map results to `{ id: d.id, ...d.data() }`.
  - Make `getClassById` return `{ id: snap.id, ...snap.data() }` and handle a missing doc.
  - When a class is created or reassigned, `arrayUnion` (and `arrayRemove` for the previous teacher) the entry `{id, isAttendanceMarkedForToday:false, completed:false}` in `teachers/{teacherId}.classes`.
- **Validate:** Create a class in the admin UI, assign a teacher, and log in as that teacher. The class card should appear and link to a valid id.

### CQ-08 — Sidebar "Log Out" does not sign out of Firebase (High, bug)
- **Evidence:** `src/components/layout/AppSidebar.tsx:135-145` does `localStorage.removeItem('attendify_role'); localStorage.removeItem('user'); … window.location.href = '/login';`. It never calls `signOut`. Compare `Navbar.tsx:192-194`, which calls `logout()`.
- **Impact:** The Firebase auth session stays persisted. After the reload, `onAuthStateChanged` fires with the old user, finds no role, and shows "User role not recognized". The browser is still authenticated against Firestore, which matters on shared school machines.
- **Fix:** Call `await logout()` from `firebaseUtils` (it already clears both keys), then navigate.
- **Validate:** Click Log Out in the sidebar, reload, and confirm `getAuth().currentUser === null` and that no "role not recognized" toast appears.

### CQ-09 — Face-recognition "Confirm & Submit" is fire-and-forget (Medium, bug)
- **Evidence:** `ClassDetail.tsx:403-411`: `onClick={() => { const toMark = …; markAttendanceForMultipleStudents(toMark); }}`
- **Impact:** There is no `await`, try/catch, `saving` flag, success toast or refresh. A failure becomes an unhandled rejection the user never sees. Double clicks send duplicate writes. `attendanceRecords` and `showSaveButton` stay set, so the "Unsaved Attendance" blocker still fires after a successful submit.
- **Fix:** Reuse `saveAttendance`: `onRecognize` already merges recognised IDs into `attendanceRecords`, so the button can call `saveAttendance()` and show `successToast` or `dangerToast`.
- **Validate:** Submit while offline. An error toast should appear. Submit while online, then navigate away. There should be no blocker dialog.

### CQ-10 — After a manual save the UI shows the old statuses; errors are swallowed (Medium, bug)
- **Evidence:** `ClassDetail.tsx:163-164` (`setAttendanceRecords([]); setShowSaveButton(false);`) and 165-166 (`catch (error) { console.error(...) }`). `attendanceStats` is only refetched when `[classId, todayKey, studentsInClass]` change (lines 85-91).
- **Impact:** After saving, the local overrides are cleared but the stats are not reloaded, so the table and stat cards show the pre-save statuses, and the teacher may think the save failed. If it really fails, nothing is shown to the user.
- **Fix:** After `markAttendanceForMultipleStudents`, either refetch `getAttendanceForClassOnDate` or merge the saved records into `attendanceStats`. Add `successToast` and `dangerToast`.
- **Validate:** Mark three students, save, and confirm the statuses stay. Simulate a failure and confirm a toast appears.

### CQ-11 — Attendance upsert ignores `classId` (Medium, bug)
- **Evidence:** `AttendanceUtils.ts:80-83` looks up existing records with only `{ field: "studentId" … }, { field: "date" … }` and then updates `{ status }`. The dead `markAttendanceForStudent` (lines 47-59) does the same, and also writes the raw `date` (not the normalized one) with no `classId`.
- **Impact:** `Student.classes` is an array, so a student can be in several classes. Marking class B updates class A's record for that day (its `classId` stays A), and class B never gets a record. Per-class rates in `StudentClasses`, `ClassList` and the admin views become wrong.
- **Fix:** Add `classId` to the lookup filter. Better, use deterministic doc IDs `${classId}_${studentId}_${date}` with `batch.set(..., {merge:true})`, which also removes the N+1 reads (see PERF-04). Delete or fix `markAttendanceForStudent`.
- **Validate:** Enroll one student in two classes, mark both on the same day, and confirm Firestore has two documents.

### CQ-12 — Face-match labels use display names, and extra face photos are never used (Medium, bug)
- **Evidence:**
  - `face-api.service.ts:40-42` `new Map(studentsWithPhotos.map(s => [s.name, s.id]))`
  - line 71 `new faceapi.LabeledFaceDescriptors(student.name, descriptions)`
  - `ClassDetail.tsx:377` `studentsList={studentsInClass.map(s => ({ id: s.id, name: s.userName || 'Unknown', profilePictureUrl: s.profilePictureUrl }))}` (no `faceImages`)
  - `faceDetection.tsx:313` (the props type has no `faceImages`)
- **Impact:** Two students with the same name, or both falling back to `'Unknown'`, collide: the map keeps only the last ID, so the wrong student is marked present and the other can never be matched. Extra face photos uploaded in `AdminStudentDetail` (which advertises "Add photos to improve recognition") never reach recognition.
- **Fix:** Use `student.id` as the descriptor label, and keep an `id → name` map for display. Pass `faceImages: s.faceImages` through `ClassDetail` and widen the `FaceRecognitionProps` type.
- **Validate:** Seed two students with the same name and different photos. Each should be recognised to the correct ID. Confirm that adding a face photo increases the number of descriptors loaded.

### CQ-13 — Infinite loaders and missing error states (Medium, bug)
- **Evidence:**
  - `StudentOverview.tsx:30`, `StudentAttendance.tsx` (init), `StudentClasses.tsx:35`, `StudentTimetable.tsx:155`, `StudentAttendanceHistory.tsx:288` all do `if (!cached?.id) return;` before `try/finally`, with `loading` initialised to `true`. These blocks also have `try { … } finally { … }` with no `catch`.
  - `AdminTeacherDetail.tsx:228` `if (loading || !teacherData) return <GlobalLoader …/>`
  - Related: CQ-01.
- **Impact:** With a missing or corrupt cache (`getCachedUser` returns null on a parse error), or a teacher ID that does not exist, the full-screen overlay never goes away. Fetch failures become unhandled rejections with no message.
- **Fix:** Call `setLoading(false)` on the early return, or move the guard inside `try`. Add `catch` blocks that set an `error` state and render an error or "not found" message. In AdminTeacherDetail, render "Teacher not found" when `!loading && !teacherData`.
- **Validate:** Clear the `user` key in localStorage while on a student route. A message should show instead of a spinner. Open `/admin/teachers/doesnotexist`.

### CQ-14 — Login with a mismatched or "guest" role hangs (Medium, bug)
- **Evidence:**
  - `appRoutes.tsx:63-77` picks the collection from the user-selected role. `getAdminById` and `getTeacherById` return `undefined` when the doc is missing, and `setUser(resolvedUser)` runs without a null check.
  - `LoginPage.tsx:88-99` only resets `loading` in `catch`.
  - `LoginPage.tsx:226` `guestLogin('guest')` stores role `guest`, which hits the `default:` branch and the toast "User role not recognized".
- **Impact:** A student who picks the "Teacher" tile authenticates successfully, then gets a null user. The login page keeps spinning, the Firebase session stays open, and no error is shown. The "Guest" tile never works.
- **Fix:** In `appRoutes`, if `resolvedUser` is falsy, call `logout()` and show a toast such as "No <role> account for this email". In `LoginPage`, reset `loading` when `currentUser` stays null, for example by listening for the failure through an event or moving login state into `AppRoutes`. Remove or fix the `guest` tile.
- **Validate:** Log in with student credentials on the Teacher tile. An error should appear, the spinner should stop, and `currentUser` should be null.

### CQ-15 — `getTeacherStudents` filters on a field that does not exist (Medium, bug)
- **Evidence:** `teachersUtils.ts:39-44` `const allStudents = await getCollection(Collections.STUDENTS); return … .filter((s) => s.teacherId === teacherId);`. `Student` has no `teacherId`, but the `[key:string]: any` index signature (CQ-21) hides this from the compiler.
- **Impact:** The "Total Students" card on `AdminTeacherDetail` is always 0. The function also reads the entire students collection (PERF-05).
- **Fix:** Derive the students from the teacher's classes: `where('classId','in', classIdsChunk)`, or the union of `class.students`.
- **Validate:** Open a teacher who has classes with students. The count should be greater than 0.

### CQ-16 — Denormalized relations drift (Medium, bug)
- **Evidence:**
  - `AdminClassDetail.tsx:87` `updateClass(id, { students: [...(cls.students || []), studentId] })` is a read-modify-write from stale state.
  - `AddStudentModal.tsx:421-438`: if the photo upload or `updateStudent` fails after `addStudent` succeeds, `onSuccess` is never called, so the student exists but is not in `class.students`.
  - `StudentList.tsx:109-117` creates students without ever updating `class.students`.
  - `EditStudentModal.tsx` (submit) changes `classId` but not `classes[]` or either class's `students`.
  - `AdminClassDetail.tsx:96` changes `teacherId` without updating the old or new `teacher.classes`.
- **Impact:** Rosters, counts, face recognition (`getStudentsInClass` queries `classId`) and the teacher dashboard drift apart. `dataIntegrityUtils.ts` was written to repair this but nothing calls it.
- **Fix:** Use `arrayUnion` and `arrayRemove` in a single `writeBatch` per relationship change. Update `class.students` inside `addStudent` (pass `classId`) rather than in callers. Treat the photo upload as best-effort after the class link is written.
- **Validate:** Add a student from `/admin/students` and confirm `classes/{id}.students` contains them. Change a student's class and confirm both classes update.

### CQ-17 — Errors converted to empty data; latent destructive repair (Medium, latent)
- **Evidence:**
  - `studentUtils.ts:28-31` `catch (error) { console.error(...); return []; }`; likewise `getStudentsInClass` (lines 39-42) and `getTeacherClasses` (`teachersUtils.ts:33-36`).
  - `dataIntegrityUtils.ts:85-93` rebuilds `class.students` from `allStudents` with `await updateClass(cls.id, { students: expected })`.
- **Impact:** Network or permission failures look like "no students" in the UI, with no error shown. If `runDataIntegrityFix` is ever wired up and `getAllStudents` fails transiently, every class's `students` array is overwritten with `[]`.
- **Fix:** Let these helpers throw and let callers show an error state. In `runDataIntegrityFix`, abort if any fetch fails or returns 0 students while classes reference students.
- **Validate:** Block Firestore in devtools and check that the UI shows an error, not empty lists.

### CQ-18 — `AddUserModal` wipes input and does not close (Medium, bug)
- **Evidence:**
  - `addUserModal.tsx:61-68` runs an effect on `[fields, JSON.stringify(initialValues)]` that calls `setValues(base)`.
  - Callers build `fields` inline on every render (`TeachersList.tsx:104-108`, `AdminClassDetail.tsx:122-131`). `TeachersList.tsx:79` calls `setLoading(true)` during submit, which re-renders the parent.
  - `addUserModal.tsx:88` `onOpenChange?.(false)` is a no-op when the dialog is uncontrolled (TeachersList passes no `open`/`onOpenChange`).
- **Impact:** Typed values are cleared whenever the parent re-renders, including mid-submit, so after an error the form is empty. In TeachersList the dialog stays open after a successful add.
- **Fix:** Reset values only when the dialog opens: keep an internal `open` state as a fallback and run the effect on `[isOpen]`. Wrap callers' `fields` in `useMemo`.
- **Validate:** Add a teacher with an existing email. The error should show and the fields should be kept. On success the dialog should close.

### CQ-19 — Fake or random data presented as real (Medium)
- **Evidence:**
  - `AttendanceOverview.tsx:115` `teachersPresent={22}`; line 124 `Math.random()` trend; line 147 `time: '1h ago'`; lines 96-107 "Monthly" chart computed over all time.
  - `ClassList.tsx:437` random room; `TeachersList.tsx:46` random experience; `StudentList.tsx:52` `const feePaid = Math.random() > 0.3;` (changes on every load).
  - `AdminTeacherDetail.tsx:246` `monthlyEarnings = 4400`, fixed `trendValue` strings, and `new Date(2025, i)` at line 250 with months not filtered by year.
  - `TeacherOverView.tsx:36-43` sample timetable with non-existent class IDs; `markAsCompleted` (169-174) is not persisted.
  - No-op buttons: Export, Mark Today, Suspend/Activate (`AdminStudentDetail.tsx:180`), View Attendance and Remove from Class (`AdminClassDetail.tsx:330-334`).
- **Impact:** Administrators may act on fabricated numbers, and fee status flips on every refresh.
- **Fix:** Hide these widgets or label them "Demo", or compute them from real data. Disable unimplemented buttons.
- **Validate:** Reload `/admin/students` twice. The fee column should be stable or removed.

### CQ-20 — Dead code and mock data shipped (Medium)
- **Evidence:**
  - `pages/SignUp.tsx:25-27` `// Simulate signup logic` then `navigate('/login')`, on the live route `/signup`.
  - `admin/tickets/ticketsData.ts:1` imports `teacher/teachersData.ts` (283 lines of mock users, including a real-looking admin UID and email). The tickets UI cannot persist anything (`TicketRoute.tsx:23 // TODO`), and the `selected` state in `TicketsList.tsx:9` is never set.
  - `teacher/tableData.ts` (empty file).
  - `constants.ts:1` `BUCKET_URL = 'https://…supabase.co/…'` is unused (AGENT.md says "No Supabase").
  - `firebaseFunctionUtils.ts` is unused and reads an undefined env var `VITE_FIREBASE_STORAGE_PROJECT_ID`.
  - `bulkDataUtils.ts` is unused, hardcodes `'teacher123'` and `'student123'`, and calls `addTeacher` (CQ-05).
  - Also unused: `dataIntegrityUtils.ts`, `TeacherClasses.tsx` (references a non-existent `teacher.name`), `admin/components/EntityList.tsx`, `admin/components/AdminSummaryCards.tsx`, `components/charts/AreaChart.tsx`, `modals/selectAttendanceMethodModal.tsx`, `modals/basicAlert.tsx`, `AttendanceUtils.markAttendanceForStudent` and `getAttendanceForStudentOnDate`, `firebaseUtils.addCollection` (a duplicate of `addDocument`) and the subcollection helpers, and the `Admins` interface.
  - Unused npm deps: `lodash`, `uuid`, `next-themes`, `@tanstack/react-table`, `@tailwindcss/vite`.
- **Fix:** Delete these, or move them to `scripts/` (seed and integrity tools run under the Admin SDK). Remove the `/signup` route or wire it to a real flow. Gate tickets behind a feature flag.
- **Validate:** `npm run build` succeeds, and `npx tsc --noEmit` is clean after removal.

### CQ-21 — Type safety (Medium)
- **Evidence:**
  - `user.interface.ts:39,67,94,112` `[key: string]: any;` on `Teacher`, `Student`, `Admin` and `Admins`, with a file-wide `eslint-disable no-explicit-any`.
  - `teachersUtils.ts:10` `teacherDoc.data() as Teacher | null` (the real value is `undefined`, with no `id`); `adminUtils.ts:9` `adminDoc.data() as Admin`.
  - `studentUtils.ts:37` `classId as unknown as FieldValue`; `buildQuery` types `value` as `FieldValue`, which is the wrong type and forces casts.
  - `PrivateRoute.tsx:24`, `TeacherOverView.tsx:57` and `ProfilePage.tsx:47` use `as unknown as` casts.
  - `AttendanceOverview.tsx:29-30` `useState<any[]>`; `StudentList.tsx:122` `catch (error: any)`.
- **Impact:** The index signature lets any typo or non-existent field compile: `s.teacherId` (CQ-15), `meta.teacher.name`, `parsed?.additionalEmail`. Missing docs are typed as present.
- **Fix:** Remove the index signatures and add the real optional fields (`phone`, `address`, `additionalEmail`). Add a typed `snapToModel<T>(snap)` that returns `{id, ...data} | null`. Type `buildQuery` values as `unknown`.
- **Validate:** `tsc --noEmit` should surface the latent errors described above, and each should then be fixed.

### CQ-22 — Race conditions on route-param change and unmount (Medium, bug)
- **Evidence:** `AdminStudentDetail.tsx:30-52`, `AdminClassDetail.tsx:51-83`, `AdminTeacherDetail.tsx:201-226`, `TeacherClassOverview.tsx:46-76` and `ClassDetail.tsx:70-91` call `setX` after `await` with no cancellation.
- **Impact:** Moving quickly between `/admin/students/A` and `/admin/students/B` (or using back and forward) can let A's slower response overwrite B's state, so the wrong student is shown and edited. Unmounting mid-fetch also sets state on an unmounted component.
- **Fix:** In each effect, add `let cancelled = false; … if (!cancelled) setX(...); return () => { cancelled = true; }`.
- **Validate:** Throttle the network, switch quickly between two IDs, and confirm the final render matches the URL.

### CQ-23 — Attendance logic duplicated with inconsistent semantics (Low)
- **Evidence:**
  - "Late" counts as present in `TeacherClassOverview.tsx:62`, `AdminStudentDetail.tsx:67,109`, `ClassList.tsx:422`, `StudentOverview.tsx:57` and `AdminClassDetail.tsx:73`, but not in `TeacherOverView.tsx:84`, `AttendanceOverview.tsx:99` or `StudentList.tsx:50`.
  - With no records the default is 100% in `ClassList.tsx:424`, `AdminClassDetail.tsx:75`, `StudentOverview.tsx:59`, `StudentClasses.tsx:52` and `TeachersList.tsx:41`, but 0% elsewhere.
  - `ClassDetail.tsx:103` counts unmarked students as Absent.
  - `STATUS_COLORS` and `getInitials` are copy-pasted in 3 and 6 files respectively.
- **Impact:** The same student or class shows different percentages on different screens.
- **Fix:** Add `src/lib/attendance.ts` with `attendanceRate(records)`, `statusOf(rate)`, `STATUS_COLORS` and the date helpers from CQ-03 and CQ-04.
- **Validate:** Compare one class's rate across the admin, teacher and student views.

### CQ-24 — Component and state hygiene (Low)
- **Evidence:**
  - `appRoutes.tsx:98` `function RoleBasedHome()` is declared inside `AppRoutes`, and `ClassDetail.tsx:211` `const AttendanceButton = (...) =>` is declared inside the component. Both get a new component type on every render, so they remount.
  - `ClassDetail.tsx:95-128` stores derived values (`presentToday`, `absentToday`, `onLeaveToday`, `tableRows`, `totalStudents`) in state via effects.
  - `ClassDetail.tsx:179,198` calls `setShowSaveButton(true)` inside a `setAttendanceRecords` updater. Updaters must be pure, and StrictMode runs them twice.
- **Fix:** Hoist the inner components or inline them as JSX. Compute derived values with `useMemo`. Move `setShowSaveButton` outside the updater, or derive it as `attendanceRecords.length > 0`.
- **Validate:** React DevTools Profiler shows no remounts of the attendance buttons when a status is clicked.

### CQ-25 — Resource cleanup and error handling in face flows (Low, bug)
- **Evidence:**
  - `AdminStudentDetail.tsx:136-142` `handleFaceDelete` has no try/catch and never calls `deleteStorageFile` (defined in `firebaseStorageUtils.ts:49` but unused). `faceImages` is updated by read-modify-write (line 124-125).
  - `faceDetection.tsx:189-203` uses a polling `setTimeout` chain and a 5 s timer that are never cleared on unmount.
  - The file input value is not reset, so picking the same file again does nothing.
  - `error` is not cleared on a successful `detectFaces`.
- **Fix:** Wrap the delete in try/catch, call `deleteStorageFile` (store the path, or derive it with `ref(storage, url)`), and use `arrayUnion` and `arrayRemove`. Use an `isMounted` ref or AbortController in `handleUpload`. Reset `e.target.value = ''`.
- **Validate:** Delete a face photo and confirm the Storage object is removed. Navigate away during recognition and confirm there are no React warnings.

### CQ-26 — Admin student month filter ignores the year (Low, bug)
- **Evidence:** `AdminStudentDetail.tsx:144-151` filters `d.toLocaleString('default', { month: 'short' }) === selectedMonth`, while the chart (lines 55-76) covers only the current year.
- **Impact:** "Jan Records" mixes January records from every year, so the count disagrees with the chart bar.
- **Fix:** Store `{year, month}` and filter on both.
- **Validate:** For a student with records from two years, the table count should equal the bar's total.

### CQ-27 — `AddClassModal` validation and flow (Low, bug)
- **Evidence:** `AddClassModal.tsx:22-25` `onSubmit({ className, teacherId, room }); onClose();` has no checks, and the `room` value is discarded by `ClassList.tsx:455-459`. The form state is never reset.
- **Impact:** Empty-name or teacherless classes can be created. The dialog closes before success is known, and stale values appear when it is reopened.
- **Fix:** Validate the fields, `await onSubmit`, close on success, reset on close, and either persist `room` or remove the field.
- **Validate:** Submitting an empty form should be blocked.

### CQ-28 — Redirect to an undefined route (Low)
- **Evidence:** `PrivateRoute.tsx:25` `<Navigate to="/unauthorized" replace />`. There is no such route, so it falls to `*` and then `RoleBasedHome`.
- **Fix:** Redirect to `/` (the role home), or add a real 403 page.
- **Validate:** A student visiting `/admin` should be redirected to `/student`.

### CQ-29 — The project does not type-check, and the build skips `tsc` (Medium, bug)
- **Evidence:** `npx tsc -p tsconfig.app.json --noEmit` reports 24 errors. The `package.json` script `"build": "vite build"` does not run `tsc -b`. Notable errors:
  - `AdminTeacherDetail.tsx:98-101` TS2322: "Property 'trendValue' does not exist on type 'StatCardProps'". The "+4 this term" and "+2% vs last month" strings are passed to a prop that does not exist and are never rendered.
  - `AdminTeacherDetail.tsx:42` TS2322 `DocumentData[]` is not assignable to `Student[]`. This comes from the untyped `getTeacherStudents` (see CQ-15).
  - `AttendanceUtils.ts:16,26,27,37,38,48,49,81,82` TS2322 and `teachersUtils.ts:28` TS2741: `string` and `string[]` are not assignable to `FieldValue`. `buildQuery`'s `value: FieldValue` type (`firebaseUtils.ts:148`) is wrong; it should be `unknown`.
  - `BarChart.tsx:83` TS2769: `background.radius` is given an array.
  - `bulkDataUtils.ts:175,194` TS2345.
  - 6× TS6133 for unused imports and locals.
- **Impact:** Type errors reach production without anyone noticing, and real UI bugs such as the dropped props are invisible. Editor type information is unreliable.
- **Fix:** Change the `value` type in `buildQuery` to `unknown`, remove the bogus `trendValue` props (or add the prop to `StatCard`), type `getTeacherStudents`, and remove unused imports. Then change the build script to `"build": "tsc -p tsconfig.app.json --noEmit && vite build"`.
- **Validate:** `npx tsc -p tsconfig.app.json --noEmit` exits 0, and `npm run build` fails when a type error is introduced.
