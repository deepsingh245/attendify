# Performance Audit — Attendify

- **Scope:** `src/`, `public/models`, `vite.config.ts`, and the existing `dist/` artifact
- **Mode:** read-only review. No source files were changed.
- **Date:** 2026-11-22

## Tooling

- **Fresh build: NOT RUN.** This audit is read-only and did not regenerate `dist/`. `tsc` and `eslint` were run once the `npm ci` finished; see `code-quality-audit.md`.
- **Existing artifact:** `dist/assets/index-PnP68LrL.js` is **2,082,978 bytes as a single chunk**, and no other JS chunks exist. This is a stale build from 2026-03-27, but the route imports have not changed since, so it shows the current state: no code splitting at all.
- **Runtime model payload:** the face models loaded by `loadModels` total about **12.4 MB** (`ssd_mobilenetv1` 5.6 MB, `face_recognition` 6.4 MB, `face_landmark_68` 0.36 MB). `public/models` holds about 15 MB in total; roughly 3 MB of it (age_gender, face_expression, mtcnn, tiny_face_detector, landmark_tiny) is never loaded.

## Summary

| ID | Sev | Title | Primary location |
|---|---|---|---|
| PERF-01 | High | No route-level code splitting: one 2.08 MB bundle for every role and for `/login` | `src/appRoutes.tsx:1-31` |
| PERF-02 | High | face-api.js and its TensorFlow core are bundled eagerly through static imports | `teacher/faceDetection.tsx:2,8-13`, `services/face-api.service.ts:1` |
| PERF-03 | High | `getAllAttendance()` reads the whole attendance collection on six admin screens | `AttendanceUtils.ts:7-11` and callers |
| PERF-04 | High | Saving attendance does one sequential `getDocs` per student, and re-saves already-saved records | `AttendanceUtils.ts:78-102`, `ClassDetail.tsx:174-183` |
| PERF-05 | Medium | `getTeacherStudents` reads the whole students collection; `getTeacherData` is a 3-step waterfall | `teachersUtils.ts:39-51` |
| PERF-06 | Medium | Request waterfalls and redundant reads on detail pages | `AdminClassDetail.tsx:56-69`, student pages, `TeacherClassOverview.tsx:51-67` |
| PERF-07 | Medium | Face descriptors rebuilt twice on first upload and again on every upload | `faceDetection.tsx:72-85,179-184` |
| PERF-08 | Medium | Heavy detector model; unused models deployed; no `isLoaded` guard | `face-api.service.ts:3-9`, `public/models/` |
| PERF-09 | Medium | Each student page refetches the same student doc and full attendance history | `student/*.tsx` |
| PERF-10 | Medium | TeacherOverView reads full student docs per class just to count them | `TeacherOverView.tsx:72-97` |
| PERF-11 | Low | ClassDetail render cost: inner component, O(N²) lookups, effect-derived state, duplicate fetch | `ClassDetail.tsx:85-128,207-266,377` |
| PERF-12 | Low | O(classes × attendance) filtering in admin aggregations | `AttendanceOverview.tsx:97-133`, `ClassList.tsx:419-438`, `TeachersList.tsx:34-49`, `StudentList.tsx:44-65` |
| PERF-13 | Low | Mock data and unused dependencies in the install and bundle | `tickets/ticketsData.ts:1`, `package.json` |

---

## Findings

### PERF-01 — No route-level code splitting (High)
- **Evidence:** `src/appRoutes.tsx:6-31` statically imports all route components (`AdminOverview`, `ClassDetail`, `AdminTeacherDetail`, `TicketsList`, the student pages, and so on). `vite.config.ts` has no `manualChunks`. `dist/assets` contains a single `index-*.js` of 2.08 MB.
- **Impact:** Every visitor, including the `/login` page and students on mobile, downloads and parses the admin dashboards, Recharts, the tickets mock data and face-api/TensorFlow before first paint. This hurts first load (LCP and TTI) noticeably on school or mobile networks.
- **Fix:**
  1. Convert route elements to `React.lazy(() => import(...))` with a single `<Suspense fallback={<GlobalLoader show />}>` around `<Routes>`, starting with `ClassDetail`, the admin pages and the tickets pages.
  2. Optionally add `build.rollupOptions.output.manualChunks` for `firebase` and `recharts`.
- **Validate:** `npm run build` should produce several chunks, and `face-api` should appear only in the `ClassDetail` chunk. Compare Lighthouse scores for `/login` before and after.

### PERF-02 — face-api.js and TensorFlow are bundled eagerly (High)
- **Evidence:**
  - `faceDetection.tsx:2` `import * as faceapi from "face-api.js";` is used only for the type `faceapi.FaceMatcher` (line 44).
  - `face-api.service.ts:1` `import * as faceapi from 'face-api.js';`, and the service is statically imported at `faceDetection.tsx:8-13`.
  - `faceDetection.tsx` is statically imported by `ClassDetail.tsx:11`, which `appRoutes.tsx:29` imports statically.
- **Impact:** face-api.js bundles `@tensorflow/tfjs-core`, the largest single contributor to the 2 MB bundle. Only teachers on the attendance page in face-recognition mode need it, and the page opens in manual mode by default (`ClassDetail.tsx:43`).
- **Fix:**
  1. In `faceDetection.tsx`, change line 2 to `import type * as faceapi from 'face-api.js'`.
  2. In `ensureModelsLoaded`, load the service with `const svc = await import('@/services/face-api.service')`, and get `bufferToImage` and the other helpers from it. Replace the `export const bufferToImage = faceapi.bufferToImage` re-export with a function.
  3. In `ClassDetail`, also `lazy()` the `FaceRecognition` component, since it only renders when `!manualAttendanceOpen`.
- **Validate:** Build and inspect the output (for example with `rollup-plugin-visualizer` or `vite build --sourcemap` plus `source-map-explorer`). The face-api chunk should load only after clicking "Switch to Face Recognition".

### PERF-03 — Whole attendance collection read on six admin screens (High)
- **Evidence:** `AttendanceUtils.ts:7-11` `buildQuery(Collections.ATTENDANCE, [])` with no filter or limit. It is called from:
  - `AttendanceOverview.tsx:45-50`
  - `ClassList.tsx:411-415`
  - `TeachersList.tsx:28-32`
  - `StudentList.tsx:35-39`
  - `AdminClassDetail.tsx:66-69`, which then filters to one class at line 72
  - `AdminTeacherDetail.tsx:206-209`, with the comment "This could be optimized"
- **Impact:** The collection grows by roughly students × school days (about 40k docs a year for 200 students), and each admin page view reads all of it. That is slow and becomes the dominant Firestore read cost. `AdminClassDetail` downloads every class's history to show one number.
- **Fix (targeted):**
  - `AdminClassDetail`: `buildQuery(ATTENDANCE, [{field:'classId',op:'==',value:id}])`.
  - `AdminTeacherDetail`: `where('classId','in', teacherClassIds)` in chunks of 30.
  - `AttendanceOverview` "today": `where('date','==', toDateKey())`. For rates, use `getCountFromServer` per status, or restrict to the current month with `where('date','>=', monthStartKey)`.
  - `ClassList`, `TeachersList`, `StudentList`: restrict to a date window, or keep per-class and per-student counters (written in the same batch as attendance) and read those instead.
- **Validate:** Compare Firestore usage (reads per page load) before and after on each admin route, and check the numbers against the old implementation on a seed dataset.

### PERF-04 — N+1 sequential reads when saving attendance (High)
- **Evidence:**
  - `AttendanceUtils.ts:78-86` runs `for (const … of attendanceList) { const existingQuery = buildQuery(...); const existingDocs = await getDocs(existingQuery); … }`.
  - `ClassDetail.tsx:176-177` (and 194) merges every already-fetched `attendanceStats` record into `attendanceRecords`, so each save re-sends the whole class.
- **Impact:** Saving a 40-student class makes 40 serial round-trips (about 40 × 100–300 ms, so several seconds) before the batch commit. Batches over 500 operations would also fail.
- **Fix:**
  1. Query once: `getAttendanceForClassOnDate(classId, date)`, then build a `Map<studentId, docId>`.
  2. Better, use deterministic IDs `${classId}_${studentId}_${date}` and `batch.set(ref, data, { merge: true })`, which needs no reads (this also fixes CQ-11).
  3. Send only records that changed: stop merging `attendanceStats` into `attendanceRecords`.
  4. Chunk batches at 500 operations.
- **Validate:** Measure save time and Firestore reads for a 20+ student class. Reads should drop from N to 0 or 1.

### PERF-05 — Teacher detail scans all students; sequential waterfall (Medium)
- **Evidence:** `teachersUtils.ts:39-44` calls `getCollection(Collections.STUDENTS)` and then filters client-side (on a field that does not exist; see CQ-15). Lines 46-51 run `getTeacherById`, then `getTeacherClasses`, then `getTeacherStudents`, each awaited in turn.
- **Impact:** Every visit to `/admin/teachers/:id` reads every student document, and three round-trips happen in sequence.
- **Fix:** Fetch the teacher, then run classes and students in parallel with `Promise.all`. Get the students with `where('classId','in', chunk)`, or count `class.students.length` without fetching the docs.
- **Validate:** The network waterfall in devtools shows parallel requests, and the read count scales with the teacher's students, not with all students.

### PERF-06 — Request waterfalls and redundant reads on detail pages (Medium)
- **Evidence:**
  - `AdminClassDetail.tsx:56-69`: `Promise.all([getClassById, getAllTeachers])`, then `getTeacherById(c.teacherId)`, which is redundant because the teacher is already in `teachers`, then `Promise.all([getStudentsInClass, getAllAttendance])`. That is three round-trips where two would do. `handleEditClass` (lines 97-103) repeats the pattern.
  - `StudentOverview.tsx:39-45` and `StudentTimetable.tsx:158-165` go student, then class, then teacher in sequence.
  - `StudentClasses.tsx:46-49`: for each class, `getClassById` and then `getTeacherById`.
  - `TeacherClassOverview.tsx:51-67`: `getClassById`, then students and attendance, then the teacher. Students and attendance only need `id`, so they could start together with the class fetch.
- **Fix:**
  - Start independent requests together: in `TeacherClassOverview` and `AdminClassDetail`, run `getStudentsInClass(id)` and the attendance query in the first `Promise.all`.
  - Look up the teacher from the `allTeachers` array already fetched.
  - For student pages, the cached user already includes `classId`, so fetch the class with `getClassById(cached.classId)` in parallel with the student doc.
- **Validate:** Count sequential request layers in the devtools network panel before and after; the target is at most 2.

### PERF-07 — Face descriptors rebuilt too often (Medium)
- **Evidence:**
  - `faceDetection.tsx:72-85`: `ensureModelsLoaded` calls `loadDescriptors()`.
  - Lines 179-184 then call `await ensureModelsLoaded(); … await loadDescriptors();` again on every upload, with the comment "Refresh descriptors on every upload".
  - `loadLabeledDescriptors` (`face-api.service.ts:44-73`) fetches every student photo and runs SSD detection, landmarks and descriptor extraction on each one.
- **Impact:** On the first upload, all student photos are downloaded and inferred twice, and every later photo upload repeats the work. With 30 students × 2 photos this is about 60 network fetches and 60 SSD inferences each time, which takes seconds of main-thread blocking.
- **Fix:**
  1. Cache the descriptors in a ref keyed on a stable signature of `studentsList` (ids plus URLs), and rebuild only when the signature changes.
  2. Remove the second `loadDescriptors()` call.
  3. Optionally persist descriptors (Float32Array to an array) to IndexedDB per photo URL.
- **Validate:** Upload two photos in a row. In the network panel, student images should be fetched once, and the second detection should be much faster.

### PERF-08 — Model choice and payload (Medium)
- **Evidence:** `face-api.service.ts:3-9` loads `ssdMobilenetv1`, `faceLandmark68Net` and `faceRecognitionNet` through `loadFromUri`, with no `isLoaded` check; the only guard is a per-instance `modelsLoadedRef` (`faceDetection.tsx:48`). `public/models` also ships about 3 MB of models that are never used.
- **Impact:** The first recognition downloads about 12.4 MB of weights. Remounting the component (navigating away and back) calls `loadFromUri` again; the HTTP cache may absorb some of this, but it still re-initialises the weights.
- **Fix:**
  - Guard each net with `if (!faceapi.nets.ssdMobilenetv1.isLoaded)` (and the same for the other two), so loading happens once per session.
  - Consider `tinyFaceDetector` (190 KB) for group photos, if accuracy is acceptable.
  - Delete the unused model files from `public/models`.
  - Add long-lived `Cache-Control` headers for `/models/*` in `firebase.json` hosting.
- **Validate:** Navigate away and back. The second recognition should make no model network requests. If switching detectors, check accuracy on a reference class photo.

### PERF-09 — Student pages refetch the same data (Medium)
- **Evidence:** `StudentOverview.tsx:33-36`, `StudentAttendance.tsx` (init), `StudentClasses.tsx:38-41` and `StudentAttendanceHistory.tsx:291` each call `getStudentById(cached.id)` and/or `getAllAttendanceForStudent(cached.id)` on mount. There is no shared cache, context or query library.
- **Impact:** Each sidebar click repeats the same reads (the student's whole attendance history) and shows a full-screen loader every time.
- **Fix:** Add a small `useStudentData()` hook backed by a module-level promise cache, or a `StudentDataProvider` around the student routes, with manual invalidation. Alternatively, adopt a query cache such as TanStack Query.
- **Validate:** Navigating between student tabs should not trigger new Firestore requests after the first load.

### PERF-10 — Teacher dashboard reads full student docs to count them (Medium)
- **Evidence:** `TeacherOverView.tsx:72-97` calls `getStudentsInClass(classItem.id)` for each class only to use `.length`, alongside `getAttendanceForClassOnDate`.
- **Fix:** Use `classItem.students.length`, or `getCountFromServer(query(..., where('classId','==',id)))`.
- **Validate:** Reads per dashboard load should drop by the total number of students.

### PERF-11 — ClassDetail render cost (Low)
- **Evidence:**
  - `ClassDetail.tsx:211` `const AttendanceButton = (...) =>` is declared inside the component, so all 3×N buttons remount on every render.
  - `getTodayStatus` (lines 207-209) does a linear `.find` over two arrays per button, which is O(N²).
  - `columns` is rebuilt on every render (225-266).
  - Derived state goes through 3 effects (95-128), causing extra commit passes.
  - The stats effect depends on `studentsInClass` (line 91), so it runs twice on mount, which means two Firestore queries.
  - Line 377 passes a new `studentsList` array on every render, which changes `loadDescriptors`, `ensureModelsLoaded` and `useImperativeHandle` (no deps) each time.
- **Fix:** Hoist `AttendanceButton` outside the component (passing `active` and `onClick`). Build a `Map` of today's statuses with `useMemo`. Compute totals and rows with `useMemo`. Change the stats effect deps to `[classId]`. Wrap `studentsList` in `useMemo`.
- **Validate:** In the React Profiler, clicking one status button should re-render rows without remounting them.

### PERF-12 — O(classes × attendance) aggregation (Low)
- **Evidence:** `attendance.filter(a => a.classId === c.id)` inside `classes.map` (`AttendanceOverview.tsx:98,113`, `ClassList.tsx:421`). `teachers.map` with `classIds.includes` over all attendance (`TeachersList.tsx:38`). `allStudents.map` with `allAttendance.filter` (`StudentList.tsx:45`). `teachers.find` per class.
- **Impact:** CPU cost grows with classes × records. It is small today and grows with PERF-03.
- **Fix:** Group once with a `Map<classId, counts>` (or `studentId`), then look up by key.
- **Validate:** Time `processDashboardData` with a 40k-record seed before and after.

### PERF-13 — Mock data and unused dependencies (Low)
- **Evidence:** `tickets/ticketsData.ts:1` imports `teacher/teachersData.ts` (283 lines) into the main bundle through `TicketsList` and `TicketRoute`. `lodash`, `uuid`, `next-themes`, `@tanstack/react-table` and `@tailwindcss/vite` are in `dependencies` but never imported. `@tailwindcss/vite` is the Tailwind v4 plugin, while the project uses Tailwind 3.
- **Impact:** A small bundle cost (the mock data), plus extra install time and supply-chain surface.
- **Fix:** Remove the unused deps. Lazy-load or remove the tickets routes (see CQ-20).
- **Validate:** `npm ls` and `npm run build` still succeed; bundle size drops slightly.
