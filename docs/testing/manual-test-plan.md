# Manual test plan: `fixes/audit-hardening`

Everything on this branch passes the automated gates (see `verification-results.md`), but no screen past `/login` has been tested in a real browser yet. This checklist covers every user-visible change on the branch. Tick the boxes as you go. If a step fails, note its ID (for example `T3`), what you saw, and any red error in the browser console (F12 → Console).

## Before you start

### 1. Run the app
```bash
git switch fixes/audit-hardening
npm ci          # dependencies changed on this branch
npm run dev     # http://localhost:5173
```

### 2. This uses live data
`npm run dev` reads `.env`, which points at the **live** Firebase project (`attendify-3`). There is no emulator mode yet (B-06). Everything you save is real:
- Use a **test class** and **test students** that you create for this, not real ones.
- Only delete face photos you uploaded yourself.
- Remove the test data when you're done.

### 3. Have accounts ready
You need one account per role:

| Role | Account to use |
|---|---|
| Admin | Your own admin account |
| Teacher | One you create in step A3 |
| Student | One you create in step A5 |

**Don't use the old guest accounts.** They're full accounts with public passwords and are being disabled (B-01). The new read-only demo logins are tested separately in section G.

### 4. About the Firestore rules
The Firestore rules on the live project are whatever is in the Firebase console. This branch's `firestore.rules` is **not deployed**. If a save fails with "permission denied", that comes from the console rules, not this branch; note it and carry on.

### 5. Testing more than one role
Use a separate browser profile or a private window for each role. All roles share `localStorage` within one profile.

## L. Login
- [ ] **L1** On `/login` there is **no "Try as Guest"** button or guest dialog.
- [ ] **L2** Choose **Admin** and sign in with the admin account. You land on `/admin`.
- [ ] **L3** Sign out. Choose **Student** but sign in with the **admin** credentials. You're signed out again and back on the login form with an error. It doesn't loop, and you aren't stuck on a spinner.
- [ ] **L4** Sign in normally, then reload the page. You stay signed in on the same page.

## A. Admin
- [ ] **A1** Sidebar: open **Teachers**, then a teacher's detail page. **Teachers** stays highlighted, not **Overview**. Do the same check for Classes and Students.
- [ ] **A2** Breadcrumbs on a detail page read `Home / Admin / Teachers / Details`, not a long id. "Admin" and "Teachers" are links.
- [ ] **A3** Teachers → **Add Teacher**: create a test teacher. Then:
  - The new teacher's login works.
  - In the Firestore console, the `teachers/{uid}` doc has **no `password` field**.
- [ ] **A4** Classes → **Add Class**, assigned to the test teacher. On the Teachers list, the teacher's **class count** goes up by one.
- [ ] **A5** Students → **Add Student**: create a test student in the test class from A4.
- [ ] **A6** Teacher detail page for the test teacher:
  - The class is listed.
  - "Class Avg. Attendance" shows **"—"** with "No attendance yet" until attendance exists. It does not show `0%`.
- [ ] **A7** Class detail page for the test class: with no attendance it shows a dash, not `0%`/`100%`. After T4 it shows the real rate.
- [ ] **A8** Student detail → **Face Recognition Photos** → **Add Photo**: upload a test image. It appears in the grid.
- [ ] **A9** Hover a face photo and click the trash icon. A **"Remove this face photo?"** dialog appears. Click **Cancel**: nothing changes.
- [ ] **A10** Remove it again and click **Remove photo**:
  - The photo disappears and a "Face photo removed." toast shows.
  - Reload the page: it's still gone.
  - In the Storage console (`core-sfh` → `attendify/students/<id>/faces/`), the file is **deleted**.
  - If you get a yellow "could not be deleted from storage" toast instead, the profile reference was removed but the Storage rules refused the delete. Note it (relates to B-03).
- [ ] **A11** Keyboard only: Tab to a face photo. The remove button becomes visible with a focus ring, and Enter opens the dialog.
- [ ] **A12** Edit Student → photo field: Tab reaches the photo picker (visible focus ring), and Enter or Space opens the file dialog.

## T. Teacher (test teacher account)
- [ ] **T1** The Overview lists the class assigned in A4, including classes assigned **after** the teacher was created.
- [ ] **T2** Open the class, then take attendance:
  - Breadcrumbs read `Home / Teacher / Class / Details / Attendance`.
  - "Class" is **not** a link.
  - The sidebar highlights **Overview**.
- [ ] **T3** Mark the test student Present and click **Save Attendance**.
  - It reports success.
  - In the Firestore console, the new `attendance` doc has:
    - `date` = **today's local date** (`YYYY-MM-DD`)
    - your class's `classId`
    - `markedBy` = the teacher's uid
    - `markedAt` = a timestamp
- [ ] **T4** Change the student to Absent and save again.
  - The **same** doc is updated: `status`, `markedBy` and `markedAt` change, and no duplicate doc is created.
  - The admin class detail (A7) now shows the rate.
- [ ] **T5** Change a status but **don't** save, then click **Log out** in the sidebar. A confirm dialog asks about unsaved attendance.
  - **Cancel** keeps you on the page with your changes.
  - **OK** logs out.
- [ ] **T6** Same as T5, using the **navbar** logout.
- [ ] **T7** With unsaved changes, click a sidebar link. The "Unsaved Attendance" dialog offers **Stay on page** and **Leave anyway**.
- [ ] **T8** Profile → edit: the photo upload is shown. Change the photo and save; the new photo shows after a reload.
- [ ] **T9** Face recognition, optional (it downloads the face models, so it's slow the first time): upload a classroom image. Recognised students are suggested.

## S. Student (test student account)
- [ ] **S1** Sidebar: Overview, Attendance, Timetable, My Classes, History, Profile. Each one highlights correctly, and "History" doesn't also highlight "Attendance".
- [ ] **S2** Attendance and History show the record from T3/T4, on the right day.
- [ ] **S3** Profile → edit: **no photo upload**. The note "Ask your teacher or admin to update your photo." is shown. Other fields (phone, address) save.
- [ ] **S4** Go to `/admin`. You're sent back to the student area and can't see the admin pages.

## N. Navigation and errors
- [ ] **N1** While signed in, open `/admin/does-not-exist`. A **"Page not found"** page appears inside the app layout, showing the path. **Go to your dashboard** returns you to your role's home.
- [ ] **N2** While signed out, open `/anything`. You're sent to `/login`.
- [ ] **N3** Click around every sidebar page for each role. Each page loads with a short loader and never stays blank. Do this on a hard reload too, because pages are now loaded on demand.
- [ ] **N4** `/signup` redirects to `/login`.

## G. Demo logins (after `npm run demo:setup … --apply`, see `docs/demo-accounts.md`)
Put the `VITE_DEMO_*` values in `.env` and restart `npm run dev`. Note: read-only is only enforced by the server once the repo rules are deployed (B-02). Before that, these steps check the in-app behaviour.
- [ ] **G1** The login page shows **Demo Admin / Demo Teacher / Demo Student** under "Just looking? Try a read-only demo". With the `VITE_DEMO_*` lines removed (restart), the buttons disappear.
- [ ] **G2** **Demo Admin** signs in with one click. An amber banner says you're exploring the demo admin account and it's read-only. Teachers, Classes and Students show the demo school (Demo 10-A, Demo 10-B, 11 students).
- [ ] **G3** As Demo Admin, try Add Teacher, Edit Student, Add Class and Add Photo. Each shows **one** notice, "This is a read-only demo account, so changes aren't saved.", with no second red "Failed…" toast. After a reload, nothing has changed.
- [ ] **G4** **Demo Teacher**: both demo classes are listed, with 15 days of history. Mark today's attendance for Demo 10-A and save: it **works**. Editing a student or your profile shows the read-only notice.
- [ ] **G5** **Demo Student**: overview, attendance and history show the sample records (and today's record from G4). Saving the profile shows the read-only notice.
- [ ] **G6** Log out of a demo account, then sign in with your own admin account. The banner is gone and edits work normally.
- [ ] **G7** Re-run the setup command with `--apply`. Today's attendance from G4 is gone again, and the demo logins still work.
- [ ] **G8** After the rules are deployed (B-02): repeat G3 and G4. Same results, and the browser console shows no unexpected permission errors for demo teacher attendance.

## D. Dark mode and layout (quick look)
- [ ] **D1** Toggle the theme on 2–3 pages. Text stays readable and dialogs (including the new face-photo dialog) look right.
- [ ] **D2** Narrow the window to phone width. The sidebar collapses and the 404 page and dialogs still fit.

## H. After deploying a preview (optional)
`public/_headers` only applies on Netlify or Cloudflare Pages.
- [ ] **H1** On the deployed preview, open DevTools → Network → the page request → Response Headers. They include:
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy`
- [ ] **H2** The app still logs in, saves attendance and loads images on that preview. The headers don't block Firebase.

## Cleanup
Delete the test student, the test class and the test teacher (admin UI, or the Firebase console for the Auth users), plus their `attendance` docs.
