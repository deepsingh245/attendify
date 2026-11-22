# Attendify UI / UX Design Audit

- **Scope:** `src/pages`, `src/components/{layout,modals,shared,charts}`, `src/features/**` (shadcn primitives in `src/components/ui` only where they affect app screens).
- **Method:** Static code review only. Every screen except `/login` needs Firebase auth, so nothing was run or clicked through. Line numbers refer to the working tree on branch `fixes/23-may` (2026-11-22).
- **Reference:** `AGENT.md` conventions: theme CSS variables instead of hardcoded palette classes, `successToast`/`dangerToast` instead of raw `toast()`, shadcn components over hand-rolled ones.
- **Theme note:** `ThemeProvider` defaults to `"system"` (`src/components/theme-provider.tsx`). Anyone whose OS is set to light mode gets the light theme first, so issues that only show in light mode affect real users from their first visit.

---

## Strengths

- **Solid token foundation.** `src/index.css` defines full light and dark HSL token sets, including sidebar and chart tokens. `tailwind.config.js` uses `darkMode: ["class"]`, and `body` applies `bg-background text-foreground`.
- **The newest screens are good models.** The student pages (`StudentOverview`, `StudentAttendance`, `StudentClasses`, `StudentTimetable`, `StudentAttendanceHistory`), `AdminClassDetail` and `AdminStudentDetail` mostly use tokens. They also have explicit empty states ("No records match the selected filters.", "You are not enrolled in any classes yet.") and responsive tables (`overflow-x-auto` plus `hidden sm:table-cell` column hiding).
- **shadcn/Radix used consistently** for Dialog, AlertDialog, DropdownMenu, Card, Table and Badge, so focus trapping, Esc-to-close and portal layering work without extra code.
- **Some good accessibility patterns already exist:** the `ThemeToggle` label (`sr-only "Toggle theme"`), the `DropdownButton` default `aria-label`, the `sr-only "Open menu"` in the `AdminClassDetail` row menu, and the `alt` text on face and preview images.
- **Toast helpers are widely adopted.** Only one raw `toast.error` call remains.
- **Good UX touches:** the unsaved-attendance guard in `ClassDetail` (`useBlocker` + `beforeunload` + AlertDialog), the status messages and destructive `Alert` in face recognition, and `AdminStudentDetail`'s ref-button file picker (the correct pattern to copy elsewhere).
- **Grids mostly use breakpoints** (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`).

---

## Summary

| ID | Sev | Area | Finding | Primary evidence | Small & safe fix? |
|---|---|---|---|---|---|
| UX-01 | High | Theme | Dark-only text colours (`text-white`, `text-slate-200/300`) on headings and body text are invisible or near-invisible in light theme | `ClassList.tsx:119`, `TeachersList.tsx:116` | Yes |
| UX-02 | High | Theme / A11y | Status palette (`text-*-400` on `/10` tints) is tuned for dark only and fails contrast in light; zero `dark:` variants in `src/features` | `StudentOverview.tsx:13-18` (+8 files) | Partly (needs a shared map) |
| UX-03 | Medium | Theme | Neutral surfaces hardcoded to `slate-800/900` render as dark blocks in light theme | `AttendanceStatCard.tsx:36,49` | Yes, per file |
| UX-04 | Medium | Theme / Charts | Charts hardcode dark-theme hex/rgba colours and bypass `--chart-*` tokens | `BarChart.tsx:70-83` | Yes (one file each) |
| UX-05 | High | A11y | Login role cards are clickable `div`s; the only focusable element is an invisible, unnamed icon button | `LoginPage.tsx:196-215` | Yes |
| UX-06 | Medium | UX | "Forgot password?" is a dead `href="#"` although `resetPassword()` exists | `LoginPage.tsx:281-286` | Yes |
| UX-07 | High | UX / Theme | `/signup` is a dead feature (fake submit), ignores the theme and has unlabelled inputs | `SignUp.tsx:19-32` | Yes (redirect) |
| UX-08 | High | UX | Sidebar "Log Out" never signs out of Firebase and triggers an error toast | `AppSidebar.tsx:135-146` | Yes |
| UX-09 | High | UX | Attendance saves fail or succeed silently; face-recognition submit is fire-and-forget | `ClassDetail.tsx:152-170, 403-411` | Yes (one file) |
| UX-10 | High | UX | Destructive actions have no confirmation (face-photo delete) or no handler (Suspend, Remove from Class) | `AdminStudentDetail.tsx:180-182, 303-309` | Medium effort |
| UX-11 | High | UX | Random or placeholder data shown as real (fee status, rooms, earnings, teachers present…) | `StudentList.tsx:52`, `AttendanceOverview.tsx:208` | Per widget |
| UX-12 | High | UX / Theme | `AdminTeacherDetail` passes wrong props to `StatCard` (white-on-white), loads forever on not-found, has an empty card | `AdminTeacherDetail.tsx:55-57, 98-101, 129-137` | Yes |
| UX-13 | Medium | A11y | Icon-only buttons without accessible names | `Navbar.tsx:49,53,68,82` (+9 files) | Yes |
| UX-14 | Medium | UX | Dead buttons with no handler (Export, Mark Today, View all, Edit, Bookmark, Message…) | `AttendanceOverview.tsx:159-166` | Yes (hide or disable) |
| UX-15 | Medium | A11y | File pickers use a `label` plus a `display:none` input, so keyboard users can't reach them | `AddStudentModal.tsx:115-127` (+4 files) | Yes |
| UX-16 | Medium | A11y / UX | Teacher class card is a `<button>` containing a dropdown `<button>`; opening the menu also navigates | `TeacherOverView.tsx:248-271` | Yes |
| UX-17 | Medium | UX | Missing or misleading loading and error states (infinite loaders, errors shown as "not found" or zeros) | `ClassDetail.tsx:66,270`, student pages | Mostly |
| UX-18 | Low | UX | Missing empty states on filtered grids and tables; "Showing 1 to 0 of 0" | `ClassList.tsx:162`, `GenericTable.tsx:102` | Yes |
| UX-19 | Medium | UX / Theme | Toaster not theme-aware; one raw `toast()`; inconsistent success feedback | `App.tsx:4,17`, `appRoutes.tsx:74` | Yes (with caveat) |
| UX-20 | High | UX | Profile edits save to the `teachers` collection for every role; no success toast; cache not refreshed | `ProfilePage.tsx:107-110` | Small (needs a util) |
| UX-21 | Medium | A11y / Forms | Dialogs missing descriptions; unlinked labels and errors; AddClass has no validation and drops "Room" | `AddClassModal.tsx:22-55` (+4 files) | Yes |
| UX-22 | Medium | A11y | Form controls with no label at all (native selects, time inputs, placeholder-only inputs) | `StudentAttendanceHistory.tsx:94-115` | Yes |
| UX-23 | Medium | A11y / UX | P/A/L attendance toggles are bare letters with no name or pressed state; attendance page has no class heading | `ClassDetail.tsx:211-223` | Yes |
| UX-24 | Medium | A11y | Mouse-only interactions: clickable div, cursor-pointer rows, chart-bar-only month selection | `AdminClassDetail.tsx:216-219`, `BarChart.tsx:84-88` | Yes |
| UX-25 | Medium | A11y / Charts | Charts lack legends or text alternatives; misleading "Monthly" title; colour-only face-box legend | `MonthlyAttendanceChart.tsx:19-38` | Yes |
| UX-26 | Medium | Responsive | Layout height bug, unwrapped table, non-wrapping header, `sm:w-80` side cards, fixed 4-col forms, transposed schedule grid | `AppLayout.tsx:12`, `WeeklySchedule.tsx:27` | Mostly |
| UX-27 | Low | Consistency | Hand-rolled buttons, chips, selects and textarea where shadcn exists; status maps duplicated in ~9 files | `TicketsList.tsx:35-49`, `StudentList.tsx:178-200` | Per file |
| UX-28 | Medium | A11y | Weak or missing focus indication on custom controls and hover-revealed actions | `AdminStudentDetail.tsx:305`, `TeacherOverView.tsx:252` | Yes |
| UX-29 | Low | Theme | LoginPage bypasses tokens (blue CTA vs violet `--primary`), no reduced-motion handling | `LoginPage.tsx:148, 302, 107-109` | Yes |
| UX-30 | Low | IA / Nav | Breadcrumbs show raw IDs and dead links; no 404; exact-match sidebar active state | `Breadcrumps.tsx:144-170`, `AppSidebar.tsx:109` | Yes |
| UX-31 | Low | Hygiene | Unused components with demo copy or broken styling (AreaChart, BasicAlert, SelectAttendanceMethodModal…) | `AreaChart.tsx:43-45` | Yes (delete) |
| UX-32 | Medium | UX | Tickets run on local sample data: status changes not persisted, unreachable detail panel, third-party avatar | `Ticket.tsx:32,42`, `TicketsList.tsx:9,61` | Medium effort |

**Severity counts:** High 11 · Medium 17 · Low 4.

### Hardcoded colour classes per file

Two counts per file:

- **Lines w/ palette colour:** lines containing any Tailwind palette colour class (`bg|text|border|from|to…-{slate,gray,red,green,…}-NNN`), `bg/text/border-white|black`, or a 6-digit hex.
- **Neutral lines [with `dark:` pair]:** lines with neutral classes (`slate/gray/zinc`, `white/black`) only. The bracketed number is how many of those lines also carry a `dark:` variant.

Semantic colours inside gradient `StatCard`s are acceptable. The neutral column is the clearest token violation.

| File | Lines w/ palette colour | Neutral lines [w/ `dark:`] |
|---|---|---|
| `pages/LoginPage.tsx` | 40 | 28 [22] |
| `features/dashboard/teacher/ClassDetail.tsx` | 21 | 4 [0] |
| `features/dashboard/admin/teachers/TeacherProfileCard.tsx` | 18 | 15 [0] |
| `features/dashboard/admin/students/AdminStudentDetail.tsx` | 17 | 5 [0] |
| `features/dashboard/student/StudentOverview.tsx` | 16 | 5 [0] |
| `features/dashboard/admin/classes/AdminClassDetail.tsx` | 16 | 4 [0] |
| `features/dashboard/admin/teachers/TeacherCard.tsx` | 15 | 7 [0] |
| `features/profile/ProfilePage.tsx` | 14 | 10 [0] |
| `features/dashboard/teacher/TeacherOverView.tsx` | 14 | 0 |
| `features/dashboard/teacher/TeacherClassOverview.tsx` | 14 | 7 [0] |
| `features/dashboard/admin/classes/ClassCard.tsx` | 13 | 6 [0] |
| `features/dashboard/admin/attendance/AttendanceOverview.tsx` | 13 | 0 |
| `features/dashboard/admin/classes/StudentListTable.tsx` (unused) | 10 | 5 [0] |
| `features/dashboard/student/StudentList.tsx` | 8 | 2 [0] |
| `features/dashboard/student/StudentAttendance.tsx` | 8 | 2 [0] |
| `features/dashboard/admin/attendance/ClassAttendanceTable.tsx` | 8 | 3 [0] |
| `features/dashboard/student/StudentAttendanceHistory.tsx` | 7 | 1 [0] |
| `features/dashboard/admin/attendance/AttendanceStatCard.tsx` | 7 | 4 [0] |
| `features/dashboard/teacher/faceDetection.tsx` | 6 | 2 [0] |
| `features/dashboard/admin/students/AddStudentModal.tsx` | 5 | 3 [0] |
| `features/dashboard/admin/attendance/TodaySummaryCard.tsx` | 5 | 5 [0] |
| `features/dashboard/admin/attendance/MonthlyAttendanceChart.tsx` | 5 | 0 (hex) |
| `pages/SignUp.tsx` | 4 | 2 [0] |
| `features/dashboard/teacher/TeacherEditStudentModal.tsx` | 4 | 2 [0] |
| `features/dashboard/admin/students/EditStudentModal.tsx` | 4 | 2 [0] |
| `features/dashboard/admin/attendance/AlertsAndFlags.tsx` | 4 | 4 [0] |
| `components/shared/StatCard.tsx` | 4 | 3 [0] |
| `components/charts/BarChart.tsx` | 4 | 0 (hex) |
| `StudentTimetable`, `TicketsList`, `TeachersList`, `RecentActivity`, `PerformanceMetrics`, `ClassList` | 3 each | 2–3 each [0] |
| `StudentClasses`, `Ticket`, `WeeklySchedule`, `selectAttendanceMethodModal` | 2 each | 0–2 [0] |
| `TeacherClasses`, `AdminTeacherDetail`, `EntityList`, `DropdownButton` | 1 each | 0–1 |

Outside `LoginPage.tsx`, **no file in `src/features`, `src/components/layout|shared|modals|charts` uses a single `dark:` variant**. Every hardcoded colour there is effectively fixed to one theme.

---

## Findings

### UX-01: Dark-only text colours make headings invisible in light theme (High)

**Evidence**
- `features/dashboard/admin/classes/ClassList.tsx:119`: `h1 … text-white` ("Classes"); `:120, :139` use `text-slate-400`.
- `features/dashboard/admin/teachers/TeachersList.tsx:116`: `h1 … text-white` ("Teachers").
- `features/dashboard/admin/classes/ClassCard.tsx:44`: class name `text-white`.
- `features/dashboard/admin/teachers/TeacherCard.tsx:41`: teacher name `text-white`.
- `features/dashboard/admin/teachers/TeacherProfileCard.tsx:19`: card `bg-slate-900/50`; `:28` name `text-white`; `:34-50` `text-slate-300`.
- `features/dashboard/teacher/TeacherClassOverview.tsx:163, 185`: `CardTitle className="text-white …"`.
- `features/dashboard/student/StudentList.tsx:226`: `h1 … text-slate-200`; `:196` "View" action `text-blue-200`.
- `features/dashboard/admin/teachers/RecentActivity.tsx:23`: `text-slate-200`.

**Impact:** On a white `--card`/`--background`, page titles, card titles and names render white-on-white or close to it. The Admin Classes and Teachers pages lose their H1 completely, and the Student List "View" action is barely visible.

**Recommended fix:** Replace with tokens:
- `text-white`, `text-slate-200` → `text-foreground`
- `text-slate-300` → `text-foreground/80`
- `text-slate-400/500` → `text-muted-foreground`
- `bg-slate-900/50` → `bg-card`
- `text-blue-200` → use `<Button variant="link">` or `text-primary`

Keep `text-white` only inside the gradient `StatCard`/profile header.

**Validation:** Switch to Light in the ThemeToggle and visit `/admin/classes`, `/admin/teachers`, `/admin/teachers/:id`, `/admin/students`, `/teacher/class/:id`; all titles should be legible. Then run `rg "text-white|text-slate-[23]00" src/features src/pages`: the only hits should be inside gradient containers.

---

### UX-02: Status colours fail contrast in light theme (High)

**Evidence**
- Duplicated maps using `text-{green,amber,red,slate}-400` on `/10` backgrounds:
  - `StudentOverview.tsx:13-18`
  - `StudentAttendance.tsx:12-17`
  - `StudentAttendanceHistory.tsx:14-19`
  - `ClassAttendanceTable.tsx:16-22`
  - `ClassCard.tsx:25-31`
  - `StudentListTable.tsx:21-27`
  - `TeacherCard.tsx:19-27`
- Inline variants of the same palette:
  - `AdminStudentDetail.tsx:94-96`
  - `AdminClassDetail.tsx:307`
  - `ClassDetail.tsx:422, 451`
  - `StudentAttendanceHistory.tsx:166-168`
  - `StudentList.tsx:148,158,168` (`text-yellow-400`)
  - `StudentTimetable.tsx:54, 83`
  - `TeacherOverView.tsx:390` (`text-emerald-300`)
  - `TeacherCard.tsx:69`

**Impact:** `text-green-400`, `text-amber-400` and `text-yellow-400` on white come out at roughly 1.5–2.3:1, well below the WCAG AA 4.5:1 minimum. Present/Late/Absent badges are the app's core information and are hard to read in light mode. Because the status maps are copy-pasted across about 9 files, they will drift.

**Recommended fix:** Create one `src/lib/status.ts` (or a `StatusBadge` component in `components/shared`) with theme-paired classes, for example `Present: "bg-green-500/10 text-green-700 border-green-600/30 dark:text-green-400 dark:border-green-500/20"`, and import it everywhere. Optionally add `--success`/`--warning` tokens to `index.css` and `tailwind.config.js` so the semantic colours become themeable like `--destructive`.

**Validation:** Check badges in both themes with a contrast checker (target 4.5:1 or better for text). `rg "STATUS_COLORS|statusStyles" src` should resolve to a single definition.

---

### UX-03: Neutral surfaces hardcoded to slate-800/900 (Medium)

**Evidence**
- `AttendanceStatCard.tsx:30, 36, 47, 49`
- `AlertsAndFlags.tsx:31, 37, 39, 42`
- `ClassAttendanceTable.tsx:63, 73, 75`
- `TodaySummaryCard.tsx:59, 67, 72-74`
- `PerformanceMetrics.tsx:29, 32`
- `WeeklySchedule.tsx:24, 30`
- `AddStudentModal.tsx:99, 106, 110`
- `EditStudentModal.tsx:118, 122`
- `TeacherEditStudentModal.tsx:108, 112`
- `TeacherClassOverview.tsx:117, 196, 201, 204, 219`
- `AdminClassDetail.tsx:287` and `TeacherClassOverview.tsx:226` (`bg-purple-900/50 text-purple-200` avatar fallback)

**Impact:** In light mode, icon wells, progress tracks, alert rows, table borders and the "No photo" avatar placeholder show up as dark grey blocks on white. The admin dashboard looks broken rather than themed.

**Recommended fix:** Map mechanically:
- `bg-slate-800/40–70` → `bg-muted` or `bg-muted/50` (and `hover:bg-muted`)
- `border-slate-700/800` → `border-border`
- `text-slate-400/500` → `text-muted-foreground`
- `text-slate-300` → `text-foreground/80`
- `bg-purple-900/50 text-purple-200` → `bg-primary/15 text-primary`

**Validation:** Visual pass of `/admin` and the Add/Edit Student dialogs in both themes. Re-run the per-file neutral-class count above; it should drop to about 0 outside gradient components.

---

### UX-04: Charts hardcode dark-theme colours and bypass `--chart-*` tokens (Medium)

**Evidence**
- `components/charts/BarChart.tsx:70` tick `#64748B`, `:74` cursor `#1E293B`, `:79` bar `#34D399`, `:83` background track `#1E1E24`. Also `:25` `color: "var(--chart-1)"` is invalid because the token is an HSL triplet and needs `hsl(var(--chart-1))`, as `AreaChart.tsx` does.
- `MonthlyAttendanceChart.tsx:26-38`: `#888888` axes, tooltip `rgba(5,5,15,0.9)`, label `#ffffff`, bars `#7c6ef0` / `#f87171`.
- `TodaySummaryCard.tsx:31-38`: dark tooltip. `AttendanceOverview.tsx:84-86`: pie hex colours.
- `AdminTeacherDetail.tsx:117-118`: dark tooltip, `#7c6ef0`.
- `ClassAttendanceTable.tsx:30-38`: sparkline rgba.

**Impact:** `ChartBar` appears on the student Attendance page, the teacher Overview and the admin Student Detail. In light mode it draws near-black background tracks behind every bar. Tooltips on the admin charts are near-black panels with default dark text, so the values are unreadable.

**Recommended fix:**
- Use `fill="var(--color-desktop)"` with `chartConfig.desktop.color = "hsl(var(--chart-2))"`.
- Track: `background={{ fill: "hsl(var(--muted))" }}`.
- Ticks: `fill: "hsl(var(--muted-foreground))"`.
- Cursor: `hsl(var(--muted))`.
- Replace Recharts `<Tooltip contentStyle>` with shadcn `<ChartTooltip content={<ChartTooltipContent/>}/>`, which is already themed.

**Validation:** Hover tooltips and inspect bar tracks on `/student/attendance`, `/admin` and `/admin/teachers/:id` in both themes.

---

### UX-05: Login role selection isn't keyboard or screen-reader accessible (High)

**Evidence:** `pages/LoginPage.tsx:196-200`: each role card is a `<div onClick>` with no `role`, `tabIndex` or key handler. `:208-215`: the only focusable element inside is an `opacity-0` icon `Button` (rotated arrow) with no `aria-label`, revealed only on `group-hover`.

**Impact:** This is the entry point to the app. Keyboard users tab onto three invisible buttons announced as "button" with no name. Screen-reader users get no "Admin / Teacher / Student" choice.

**Recommended fix:** Render each card as `<button type="button" onClick={() => handleRoleClick(key)} className="… text-left w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">`. Remove the nested `Button`, or make it a decorative `<ArrowRight aria-hidden />`. The current look is preserved.

**Validation:** Tab through `/login`: each card gets a visible focus ring and Enter/Space selects the role. Axe or Lighthouse should report no "buttons must have discernible text" error.

---

### UX-06: "Forgot password?" is a dead link (Medium)

**Evidence:** `pages/LoginPage.tsx:281-286` uses `href="#"`. `resetPassword(email)` exists in `src/firebase/firebaseUtils.ts` (listed in `AGENT.md`).

**Impact:** The link scrolls or jumps to `#` and does nothing. Users who forgot their password have no path forward.

**Recommended fix:** Change it to `<Button type="button" variant="link" size="sm">`. The handler should validate that `email` is filled, call `resetPassword(email)`, and then show `successToast("Reset link sent")` or `dangerToast(getAuthErrorMessage(err))`. If reset isn't supported for guest accounts, remove the link.

**Validation:** Enter an email, click the button, and confirm a toast appears and the reset email arrives (test project).

---

### UX-07: `/signup` is a dead feature that ignores the theme (High)

**Evidence**
- `pages/SignUp.tsx:19-28`: "Simulate signup logic" just navigates to `/login`, so no account is created.
- `:31-32`: `bg-gray-50` / `bg-white` hardcoded.
- `:39-64`: three inputs with placeholders only, no labels.
- `:66` `text-red-500`; `:69` `text-blue-600`.
- `:4` loads `logo_blk.png`, a black logo, which disappears on dark backgrounds once themed.
- Routed at `appRoutes.tsx:116` but linked from nowhere (`rg "/signup" src` finds only the route).

**Impact:** Anyone reaching `/signup` sees an off-brand white page, fills in a form, and is silently sent to login with no account. Accounts are actually created by admins (`AddStudentModal`, `TeachersList`).

**Recommended fix:** Pick one:
1. **(Recommended)** Replace the route with `<Navigate to="/login" replace />` and delete `SignUp.tsx`.
2. If self-signup is planned, rebuild it on `Card` + `Field`/`Label` + tokens (`bg-background`, `bg-card`, `text-destructive`, `text-primary`) and wire it to `signup()`.

**Validation:** Visiting `/signup` redirects to `/login`. Or, if rebuilt, it renders correctly in both themes and creates a user.

---

### UX-08: Sidebar "Log Out" doesn't actually sign out (High)

**Evidence:** `components/layout/AppSidebar.tsx:135-146`: removes `attendify_role` and `user` from localStorage, then `window.location.href = '/login'`. It never calls `logout()`. The Navbar's Logout correctly calls `logout()` (`Navbar.tsx:36-38`, `:92`).

**Impact:** The Firebase session survives. On reload, `onAuthStateChanged` fires with a user but no cached role, so `appRoutes.tsx:73-74` shows "User role not recognized. Please log in again." That is an error toast on a normal logout, and the auth session is left open on shared school computers.

**Recommended fix:** `onClick={async () => { await logout(); }}`, using the same util as the Navbar. Optionally swap the raw `<button>` and inline SVG for `SidebarMenuButton` + lucide `LogOut` with `tooltip="Log out"` (which also fixes the collapsed-state label, see UX-13).

**Validation:** Log out from the sidebar, then reload `/admin`. You should land on `/login`, see no error toast, and `getAuth().currentUser` should be null.

---

### UX-09: Attendance saves give no feedback (High)

**Evidence**
- `features/dashboard/teacher/ClassDetail.tsx:152-170`: `saveAttendance` swallows errors (`console.error`) and shows no success toast.
- `:403-411`: the face-recognition "Confirm & Submit" calls `markAttendanceForMultipleStudents(toMark)` without `await`, without `setSaving`, without try/catch, and without clearing `showSaveButton`. The unsaved-changes guard therefore still fires after a successful submit.

**Impact:** Marking attendance is the teacher's primary task. Teachers can't tell whether it saved, a failed save looks identical to a successful one, and after a face-recognition submit they're wrongly warned about unsaved changes when leaving.

**Recommended fix:** Make both paths `async` with `setSaving(true)` → `await` → `successToast("Attendance saved for N students")` → reset `attendanceRecords` and `showSaveButton`; on `catch`, `dangerToast("Couldn't save attendance. Try again.")`; in `finally`, `setSaving(false)`. Reuse `saveAttendance` for the face path, since `onRecognize` already merges records into `attendanceRecords`.

**Validation:** Save in both modes and confirm a success toast, a reset Save button, and no blocker on navigation. Simulate offline and confirm the error toast and that the data is retained.

---

### UX-10: Destructive actions without confirmation, or without any handler (High)

**Evidence**
- `features/dashboard/admin/students/AdminStudentDetail.tsx`:
  - `:303-309`: face-photo delete fires immediately on click, with no confirm and no try/catch (`handleFaceDelete` `:136-142` has no error path). The button is `opacity-0 group-hover:opacity-100`, so it's invisible to keyboard and touch users, and its only accessible name is `title="Remove"`.
  - `:180-182`: the red "Suspend"/"Activate" button has no `onClick`.
- `features/dashboard/admin/classes/AdminClassDetail.tsx:332-334`: red "Remove from Class" menu item has no handler; `:330` "View Attendance" has no handler either.
- `components/modals/basicAlert.tsx` (the only confirm component) is unused, and as written it's uncontrolled (`:16-19`, `disabled={showAlert}` on its own trigger).

**Impact:** One mis-click permanently deletes a face sample, which lowers recognition accuracy. Red "destructive" controls that do nothing erode trust.

**Recommended fix:**
- Refactor `BasicAlert` into a controlled `ConfirmDialog({ open, onOpenChange, title, description, confirmLabel, onConfirm, destructive })` that uses `AlertDialogAction className={buttonVariants({variant:"destructive"})}`.
- Wrap the face delete in it, and add try/catch with `dangerToast`.
- Add `focus-visible:opacity-100`, `aria-label="Remove face photo N"` and an always-visible small trash icon on touch (`sm:opacity-0 sm:group-hover:opacity-100`).
- Hide "Suspend" and "Remove from Class" until they're implemented, or wire them through `ConfirmDialog`.

**Validation:** Deleting a face photo asks for confirmation, can be cancelled, and is reachable with Tab and Enter. No red control remains that does nothing.

---

### UX-11: Placeholder or random data presented as real (High)

**Evidence**
- `StudentList.tsx:52`: `feePaid = Math.random() > 0.3`. The fee status changes on every load.
- `ClassList.tsx:59`: `room: Room ${random}`.
- `TeachersList.tsx:46`: random experience fallback.
- `AttendanceOverview.tsx`:
  - `:208` `teachersPresent={22}`
  - `:117` random 7-day "trend" sparklines
  - `:139` every alert says "1h ago"
  - `:155` "Academic Year 2025–26" (also at `ClassList.tsx:121`, `TeachersList.tsx:118`, `AdminClassDetail.tsx:153`, `AdminStudentDetail.tsx:169`)
- `AdminTeacherDetail.tsx:73, 98-101`: "Monthly Earnings $4,400", "+4 this term", "+2% vs last month".
- `PerformanceMetrics.tsx:10-16`, `RecentActivity.tsx:4-8`, `WeeklySchedule.tsx:4-10`: static arrays, the same for every teacher.
- `TeacherProfileCard.tsx:26`: "History" badge for every teacher; `:38-50` fake phone, department and qualification fallbacks; `:59` "Active".
- `AdminClassDetail.tsx`: `:192` "Subjects 1", `:236` fixed schedule, `:305-310` every student "Active".
- `StudentTimetable.tsx:12-13, 83-85`: same 8–2 "Active" slot every weekday.
- `TeacherOverView.tsx:36-43`: `sampleTimetable` (classIds `C101…` that don't match real classes, so "Open" silently does nothing at `:396-402`).

**Impact:** Admins could act on fabricated fee statuses or a fake "22 teachers present". Values that change on refresh make the product look buggy. Profile pages show invented phone numbers and qualifications for real staff.

**Recommended fix:** Show only data you have.
- For unknown fields render `—` or "Not provided" (as `ProfilePage` already does).
- Remove the Fee Status column until a payments source exists.
- Derive teachers-present from data or hide that block.
- Compute the academic year from the date.
- Where a demo widget must stay, add a `Badge variant="outline">Sample data</Badge>` in the `CardHeader` so it's clearly labelled.

**Validation:** Reload each page twice and confirm no value changes without a data change. `rg "Math.random" src/features` returns nothing.

---

### UX-12: AdminTeacherDetail renders broken stat cards, loads forever, has an empty section (High)

**Evidence:** `features/dashboard/admin/teachers/AdminTeacherDetail.tsx`:
- `:98-101`: `StatCard` gets `trendValue` (not a prop) and no `gradient`. `StatCard.tsx:13` therefore renders `bg-gradient-to-br undefined text-white`, which is white text on a white card in light mode, with unstyled icons and `colorText` undefined.
- `:55-57`: `if (loading || !teacherData)` shows the full-screen loader, so a not-found ID or a fetch error spins forever.
- `:129-137`: "Assigned Classes" card body is an empty comment.
- `:77`: chart months are hardcoded to year 2025.

**Impact:** The page an admin opens for every teacher shows unreadable KPIs, an empty card, and can hang indefinitely.

**Recommended fix:**
- Pass `gradient`/`colorText`/`subtitle` like the other pages (e.g. `gradient="from-blue-500 to-indigo-600" colorText="text-blue-100" icon={<Users className="w-5 h-5 text-white"/>}`), and drop the fake trend strings (UX-11).
- Split the states: `if (loading) <GlobalLoader/>; if (!teacherData) <EmptyState "Teacher not found" + back button/>`.
- Render `classes.map(c => <Link to={/admin/classes/${c.id}}>…)` with a "No classes assigned" fallback.
- Use the current year.

**Validation:** Open a valid teacher (readable cards in both themes) and an invalid ID (shows "not found", no spinner).

---

### UX-13: Icon-only buttons without accessible names (Medium)

**Evidence**
- `components/layout/Navbar.tsx:49` (menu), `:53` (back), `:68` (notifications), `:82` (account avatar).
- `AdminClassDetail.tsx:138-145` (back); `AdminStudentDetail.tsx:158` (back); `TeacherClassOverview.tsx:104-111` (back).
- `ClassCard.tsx:87` (edit); `TeacherCard.tsx:47` (more), `:77` (bookmark).
- `StudentAttendanceHistory.tsx:172-192` (prev/next page).
- `LoginPage.tsx:209`.
- `AppSidebar.tsx:135-151`: the text label is removed when collapsed and there's no tooltip.
- `ProfilePage.tsx:174-182`: upload label with only an icon.

Good examples already in the codebase: `ThemeToggle.tsx:21`, `AdminClassDetail.tsx:316`, `DropdownButton.tsx:52`.

**Impact:** Screen readers announce "button" with no purpose on every page's navbar and pagination.

**Recommended fix:** Add `aria-label` ("Open navigation", "Go back", "Notifications", "Account menu", "Previous page", "Next page", "Edit class", "More actions", "Log out", "Change profile photo") and `aria-hidden` on the decorative icons. Also add a `Tooltip` for sighted users on the ambiguous ones (Bell, Bookmark).

**Validation:** Run axe on each page: zero "button-name" violations.

---

### UX-14: Dead buttons that do nothing (Medium)

**Evidence**
- `AttendanceOverview.tsx:159-162` (Export), `:163-166` (Mark Today).
- `ClassList.tsx:125-128` and `TeachersList.tsx:122-125` (Export).
- `ClassAttendanceTable.tsx:58` (View all).
- `ClassCard.tsx:87` (Edit).
- `TeacherCard.tsx:47, 77` (More, Bookmark).
- `TeacherProfileCard.tsx:65-70` (Message, Schedule).
- `AlertsAndFlags.tsx:31`: `cursor-pointer` rows with no action.
- `Navbar.tsx:66-77`: notifications menu permanently empty.

**Impact:** Prominent primary and secondary actions on the admin home page do nothing, so users assume the app is broken.

**Recommended fix:** Remove unbuilt actions, or render them `disabled` with a "Coming soon" `Tooltip`. Wire the cheap ones:
- "Mark Today" → `/admin/classes`
- "View all" → `/admin/classes`
- `ClassCard` Edit → open `AddUserModal` edit as in `AdminClassDetail`

Remove `cursor-pointer` from non-interactive rows.

**Validation:** Every clickable-looking control either does something or is visibly disabled with an explanation.

---

### UX-15: File pickers can't be reached by keyboard (Medium)

**Evidence:** A `<Label htmlFor>` acts as the button and the `<Input type="file" className="hidden">` uses `display:none`, which removes it from the tab order:
- `AddStudentModal.tsx:115-127`
- `EditStudentModal.tsx:128-137`
- `TeacherEditStudentModal.tsx:117-129`
- `ProfilePage.tsx:174-182`
- `faceDetection.tsx:252-273` (classroom photo dropzone, the core face-attendance input) and `:290-299` ("Change photo")

**Impact:** Keyboard-only users can't add student photos, change their profile photo, or upload a classroom image.

**Recommended fix:** Copy the pattern already used in `AdminStudentDetail.tsx:276-292`: a hidden input plus a real `<Button onClick={() => ref.current?.click()}>`. Alternatively, swap `hidden` for `sr-only` on the input and add `focus-within:ring-2 focus-within:ring-ring` to the label/dropzone.

**Validation:** Tab to each picker, press Enter, and the OS file dialog opens. The focus ring is visible.

---

### UX-16: Nested interactive elements in teacher class cards (Medium)

**Evidence:** `features/dashboard/teacher/TeacherOverView.tsx:248-271`: a `<button onClick={navigate}>` wraps a `Card` containing `DropdownButton`, which is itself a `<button>`. `markAsCompleted` stops propagation only on the menu item, not on the trigger. `:252`: the outer button has only `hover:scale-105`, with no focus style.

**Impact:** This is invalid HTML (a button inside a button). Clicking "⋯" to open the menu bubbles a click to the outer button and navigates away. Keyboard focus on the card is invisible.

**Recommended fix:** Make the card a `div` with an explicit "Open class" `Button`/`Link` (or a stretched `<Link>` on the title), and keep `DropdownButton` as a sibling. Alternatively, add `onClick={e => e.stopPropagation()}` on a wrapper around `DropdownButton` and change the outer element to `role="link"`. The first option is cleaner. Add `focus-visible:ring-2 ring-ring`.

**Validation:** Opening the menu doesn't navigate. The HTML validator and axe report no nested-interactive issues.

---

### UX-17: Missing or misleading loading and error states (Medium)

**Evidence**
- **Infinite loaders:**
  - `ClassDetail.tsx:66`: `teacherId = "T001"` hardcoded, and `:270-272` keeps the loader up until that teacher exists.
  - `AdminTeacherDetail.tsx:55-57` (see UX-12).
  - Student pages `return` before `setLoading(false)` when there's no cached id: `StudentOverview.tsx:30`, `StudentAttendance.tsx:29`, `StudentAttendanceHistory.tsx:38`, `StudentClasses.tsx:35`, `StudentTimetable.tsx:23`. They also have `try/finally` with no `catch`, so a failure renders as an empty page.
- **Errors shown as data:**
  - `AttendanceOverview.tsx:47-49` logs only, so the dashboard shows zeros as if real.
  - `AdminClassDetail.tsx:76-78` and `AdminStudentDetail.tsx:45-47` show "not found" on a network error.
  - `TeacherOverView.tsx:101-103` swallows errors and has no loading state, so "No classes assigned yet." flashes during load and persists on error.
- **Loading UX:**
  - Every page uses the blocking full-screen `GlobalLoader` (`global-loader.tsx:13`), which has no `role="status"`/`aria-live`.
  - `components/ui/skeleton.tsx` exists but no page uses it.
  - `ProfilePage.tsx:150` shows a bare "Loading…".

**Impact:** Teachers can be stuck on a spinner on the attendance page. Admins see "0 students" during an outage and may draw wrong conclusions.

**Recommended fix:**
- Use the three-state pattern everywhere: `loading` → Skeleton/inline spinner; `error` → an `Alert variant="destructive"` with a Retry button; `empty` → the existing empty copy.
- Always `setLoading(false)` on early return.
- Derive the teacher from `getCachedUser()` instead of `"T001"`.
- Add `role="status" aria-live="polite"` to `GlobalLoader`.

**Validation:** Throttle or go offline in DevTools for each page: an error with retry appears instead of zeros or an endless spinner. Screen readers announce "Loading…".

---

### UX-18: Missing empty states (Low)

**Evidence**
- `ClassList.tsx:162-166` and `TeachersList.tsx:166-170`: a search or filter with no matches renders nothing.
- `ClassAttendanceTable.tsx:72-85`: empty `tbody`.
- `GenericTable.tsx:102`: shows "Showing 1 to 0 of 0" when empty.

**Impact:** A blank area reads as "still loading" or "broken".

**Recommended fix:** Add `filtered.length === 0 && <Card><CardContent className="py-12 text-center text-muted-foreground">No classes match "{query}". <Button variant="link" onClick={clear}>Clear filters</Button></CardContent></Card>`. In `GenericTable`, render "No results" instead of the range when `total === 0`.

**Validation:** Search "zzz" on `/admin/classes` and `/admin/teachers`: a friendly empty state appears.

---

### UX-19: Toast setup isn't theme-aware and feedback is inconsistent (Medium)

**Evidence**
- `App.tsx:4, 17` imports `Toaster` straight from `sonner`, bypassing the themed `components/ui/sonner.tsx` (which reads `useTheme`).
- `appRoutes.tsx:74` uses raw `toast.error(...)`, contrary to AGENT.md.
- Success feedback is inconsistent:
  - `TeacherEditStudentModal` toasts on save, but the admin `EditStudentModal.tsx:90-93` doesn't.
  - `ProfilePage.tsx:110` has no success toast.
  - `ClassDetail` save (UX-09).
- `components/ui/sonner.tsx:29-32` passes `var(--popover)`, an HSL triplet, as a colour. It needs `hsl(var(--popover))`, which matters once that Toaster is used.

**Impact:** Toasts ignore the chosen theme, and users get confirmation for some saves but not others.

**Recommended fix:**
- In `App.tsx`: `import { Toaster } from '@/components/ui/sonner'`. The caveat: also wrap the CSS vars in `hsl()` in `ui/sonner.tsx`. That is a regenerated shadcn file, so note it in the commit or reinstall.
- In `appRoutes.tsx:74`: `dangerToast(...)`.
- Add `successToast` after every successful mutation.

**Validation:** Trigger success and error toasts in both themes: colours match the theme. `rg "toast\(|toast\.(error|success)" src --glob '!lib/utils.ts' --glob '!components/ui/**'` returns nothing.

---

### UX-20: Profile edits don't persist for students or admins (High)

**Evidence:** `features/profile/ProfilePage.tsx:107` calls `updateTeacherProfile(currentUser.id, …)` for every role, and that writes to `Collections.TEACHERS` (`teachersUtils.ts:103-108`). `:110` gives no success toast and doesn't update the `localStorage` cache, so values revert after a reload. `:236` has `Label htmlFor="email"` with no matching control.

**Impact:** Students and admins edit phone and address, the edit appears to succeed, and it's gone on the next visit (or a stray document is written to `teachers`). This is a dead feature for 2 of 3 roles.

**Recommended fix:** Pick the update function by role (`updateStudent`, an admin equivalent, or `updateTeacherProfile`). After saving, refresh the cached user (`localStorage.setItem('user', …)`) and call `successToast("Profile updated")`. Drop the `htmlFor` on the read-only email label.

**Validation:** As each role, edit your phone, save, and reload: the new value persists and the Firestore doc is in the correct collection.

---

### UX-21: Dialog and form-semantics gaps (Medium)

**Evidence**
- **No `DialogDescription`:** `AddStudentModal.tsx:96-101` uses a plain `<p>`; `EditStudentModal.tsx:112-114`; `TeacherEditStudentModal.tsx:101-103`; `AddUserModal` when no `description` is passed (`TeachersList.tsx:126-136` "Add Teacher"). Radix warns about this in the console.
- **Unlinked label:** `AddClassModal.tsx:40-42` has `Label htmlFor="teacher"` but the `SelectTrigger` has no `id`.
- **AddClassModal behaviour:** `:22-25` submits with no validation (empty class name allowed), and "Room" is collected but discarded (`ClassList.tsx:75-82`).
- **Error text:** `AddStudentModal.tsx:180`, `EditStudentModal.tsx:201`, `TeacherEditStudentModal.tsx:171`, `AddUserModal.tsx:158` use `text-red-500`/`text-destructive` and aren't tied to fields with `aria-describedby`/`aria-invalid`, and have no `role="alert"`.
- **Default password:** `TeachersList.tsx:85` silently sets the password `teacher123`, and the admin is never told the credentials.

**Impact:** Screen readers get no dialog context or error announcements. Admins can create blank classes and think they set a room. New teachers can't log in because nobody knows their password.

**Recommended fix:**
- Use `DialogDescription` everywhere (`sr-only` if visually redundant).
- Add `id="teacher"` on the `SelectTrigger`.
- Validate the required name and disable submit until it's filled.
- Either persist `room` or remove the field.
- Use `<p role="alert" className="text-sm text-destructive">`.
- Add a password field to Add Teacher (as Add Student has), or show the generated credentials in the success state.

**Validation:** No Radix "Missing Description" warnings in the console. Submitting an empty class name shows an inline error. Screen readers announce errors.

---

### UX-22: Form controls with no label (Medium)

**Evidence**
- `StudentAttendanceHistory.tsx:94-115`: two native `<select>`s with no label or `aria-label`.
- `TeacherOverView.tsx:422-465`: native select, two `type="time"` inputs (which can't show a placeholder) and two placeholder-only `Input`s. These are unstyled native controls (`border rounded`) rather than shadcn `Select`/`Input`.
- `SignUp.tsx:39-64` (see UX-07).

**Impact:** Screen readers announce "combo box" or "edit text" with no purpose. The time inputs give no hint which is start and which is end.

**Recommended fix:** Add visible `Label`s, or at least `aria-label="Filter by month"`, `"Filter by status"`, `"Start time"`, `"End time"`. Migrate to `components/ui/select` for consistent theming.

**Validation:** axe reports no "label" or "select-name" violations on `/student/attendance-history` and `/teacher` (edit mode).

---

### UX-23: Attendance toggles don't communicate meaning or state (Medium)

**Evidence**
- `features/dashboard/teacher/ClassDetail.tsx:211-223`: P/A/L buttons render a single letter (`type[0]`), and the selected state is shown only by `variant`. There's no `aria-label`, `aria-pressed` or tooltip.
- The page has no heading naming the class or date. `classData` is fetched but discarded (`:42`, `[, setClassData]`).
- `:232`: a broken `<img>` appears when `profilePictureUrl` is undefined (no `Avatar` fallback, unlike the rest of the app).

**Impact:** Screen readers hear "P, button" × 3 per student, with no selected state. Sighted teachers have to infer what "L" means. With several classes, nothing confirms which class they're marking.

**Recommended fix:**
- `aria-label={`Mark ${row.name} ${type}`}`, `aria-pressed={active}`, `title={type}`.
- Add `<h1>{classData.className} · {today}</h1>` above the mode toggle.
- Swap `img` for `Avatar` + `AvatarFallback`.

**Validation:** The screen reader announces "Mark Jane Present, toggle button, pressed". A class title is visible.

---

### UX-24: Mouse-only interactions (Medium)

**Evidence**
- `AdminClassDetail.tsx:216-219`: teacher row `<div onClick>` with no role, `tabIndex` or key handler.
- `AlertsAndFlags.tsx:31`: `cursor-pointer` rows.
- `components/charts/BarChart.tsx:84-88`: `onBarClick` is mouse-only. In `AdminStudentDetail.tsx:317-322` it is the only way to change the month shown in the records table, and in `TeacherOverView.tsx:326-332` the only way to jump to a class.

**Impact:** Keyboard users can't open the teacher from a class page, or view any month other than the current one in a student's records.

**Recommended fix:** Use a `<Link to={/admin/teachers/${id}}>` styled as the current row. Add a month `Select` (or a row of month `Button`s) above the records table in `AdminStudentDetail` and keep bar-click as an enhancement.

**Validation:** Change the month and open the teacher using the keyboard only.

---

### UX-25: Charts lack legends and text alternatives (Medium)

**Evidence**
- `MonthlyAttendanceChart.tsx:19-38`: two series distinguished only by colour (purple vs red), with no `<Legend/>`. The title says "Monthly Attendance… this month", but `AttendanceOverview.tsx:90-101` feeds all-time per-class data.
- `AdminTeacherDetail.tsx:113-120`: no `accessibilityLayer`, no summary.
- `ClassAttendanceTable.tsx:24-44`: random sparkline (UX-11).
- `faceDetection.tsx:122-133`: green, amber and red boxes with no legend explaining the confidence bands.
- `ChartBar` does pass `accessibilityLayer` (good) but has no textual summary.

**Impact:** Colour-blind users can't tell Present from Absent bars. The chart title misstates what's plotted. Screen-reader users get no data.

**Recommended fix:**
- Add `<Legend />` (or shadcn `ChartLegend`).
- Rename the title to "Attendance by class" with description "All recorded sessions".
- Add a visually hidden summary (`<p className="sr-only">Highest: 10-A 96%, lowest: 9-B 71%</p>`) or a `<table className="sr-only">` of the data.
- Add a small legend row under the face image: "■ Green ≥ 60% match · ■ Amber 45–60% · ■ Red unknown".

**Validation:** Run a colour-blindness simulator in DevTools Rendering and confirm the series are distinguishable via the legend. Check that screen readers read the summary.

---

### UX-26: Responsive and layout defects (Medium)

**Evidence**
- `components/layout/AppLayout.tsx:12`: `<main className="overflow-y-auto … h-full">` inside an `h-screen flex-col` with the NavBar above it. `main` gets 100% height plus the navbar's height, so the bottom of every page is clipped or double-scrolls. `ProfilePage.tsx:159` and `TeacherOverView.tsx:177` add `min-h-screen` inside it, which makes it worse.
- `ClassAttendanceTable.tsx:61`: raw 5-column `<table>` (with a `w-24` sparkline) and no `overflow-x-auto` wrapper, in a half-width card, so it overflows on phones.
- `AdminStudentDetail.tsx:156`: header is `flex justify-between` without wrap. Title, ID badge, Edit and Suspend overflow at about 360px. (Compare `AdminClassDetail.tsx:136`, which uses `flex-col sm:flex-row` correctly.)
- `AdminStudentDetail.tsx:225` and `TeacherProfileCard.tsx:19`: `sm:w-80` inside `flex-col lg:flex-row`, so from 640–1023px the card is pinned at 320px in a single column, leaving dead space.
- `AddClassModal.tsx:35-55` and `EditStudentModal.tsx:142-197`: `grid-cols-4` with right-aligned labels at every width, so labels are cramped on phones.
- `GenericTable.tsx:106-115`: renders one button per page with no cap.
- `WeeklySchedule.tsx:22-34`: slots are flattened day-by-day into a row-major 5-column grid, so Monday's three periods appear under MON, TUE and WED. The layout is transposed.

**Impact:** Clipped content on every page, horizontal scrolling on the admin dashboard on mobile, and a schedule that shows wrong information.

**Recommended fix:**
- `main`: `flex-1 min-h-0 overflow-y-auto` (drop `h-full`); remove the nested `min-h-screen`.
- Wrap the table in `<div className="overflow-x-auto">` and hide the Trend column below `sm`.
- Header: `flex flex-col sm:flex-row gap-3`.
- `sm:w-80` → `lg:w-80`.
- Form rows: `grid grid-cols-1 sm:grid-cols-4` with `sm:text-right` labels.
- Cap pagination (first, prev, current ±1, next, last).
- WeeklySchedule: iterate period index outer, day inner (`[0,1,2].flatMap(p => days.map(d => schedule[d][p]))`).

**Validation:** DevTools at 360 / 768 / 1280px: no horizontal page scroll, no clipped page bottoms, schedule columns match the days.

---

### UX-27: Hand-rolled components where shadcn equivalents exist (Low)

**Evidence**
- Raw `<button>`s:
  - `TicketsList.tsx:35-40` (`text-blue-600`)
  - `StudentList.tsx:194-200` (`text-blue-200`)
  - `AppSidebar.tsx:135-149` (inline SVG instead of lucide `LogOut`)
- Raw `<textarea>`: `addUserModal.tsx:121-127`.
- Native `<select>`: `StudentAttendanceHistory.tsx:94-115`, `TeacherOverView.tsx:422-435`.
- Light-only chips: `Ticket.tsx:23-27`, `TicketsList.tsx:26-28, 47-49` (`bg-red-100 text-red-800`), `StudentList.tsx:178-186`.
- Status maps duplicated in about 9 files (UX-02).
- `components/ui/global-loader.tsx:14-16`: `bg-white dark:bg-slate-800` instead of `bg-popover text-popover-foreground`.
- `EntityList.tsx:66`: `bg-indigo-500`.

**Impact:** Inconsistent focus rings, hover states and theming; more places to fix for every design change.

**Recommended fix:**
- `Button variant="link"` / `"ghost"` for row actions.
- `SidebarMenuButton` + `LogOut` for logout.
- Add `Textarea` via `npx shadcn@latest add textarea`.
- Use `ui/select`.
- One shared `StatusBadge`/`PriorityBadge` with theme-paired classes.
- `GlobalLoader` → `bg-popover`.

**Validation:** `rg "<button|<select|<textarea" src/features src/components/layout src/components/shared` returns only intentional cases.

---

### UX-28: Weak or missing focus indication (Medium)

**Evidence**
- `AdminStudentDetail.tsx:305`: delete control stays `opacity-0` while focused.
- `TeacherOverView.tsx:252`: card button has no focus style.
- `TicketsList.tsx:36`, `StudentList.tsx:196`, `AppSidebar.tsx:136`: raw buttons with no `focus-visible` styles.
- `LoginPage.tsx:273, 294`: inputs override the focus treatment with `focus:ring-blue-500/20` (20% opacity).
- `components/ui/button.tsx:8`: shadcn Button uses a 1px `focus-visible:ring-1`, which is faint on gradients and coloured surfaces.

**Impact:** Keyboard users lose track of focus, and on the face-photo grid they focus an invisible control.

**Recommended fix:**
- Add `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background` to custom controls.
- Add `focus-visible:opacity-100` wherever `group-hover:opacity-100` is used.
- Remove the `focus:ring-blue-500/20` overrides on login inputs.

**Validation:** Tab through `/login`, `/teacher`, `/admin/students/:id` and `/admin/tickets`: every focus stop is clearly visible in both themes.

---

### UX-29: LoginPage bypasses the token system (Low)

**Evidence**
- `LoginPage.tsx`: 28 neutral-colour lines (22 with `dark:` pairs). It works in both themes, but every value is a hand-tuned slate rather than a token.
- `:148` card `bg-white/80 dark:bg-slate-900/80`.
- `:302` primary CTA is `bg-blue-600`, while the app's `--primary` is violet (262°), so the login brand colour differs from every in-app primary button.
- `:107-109`: `animate-pulse` background blobs with no `motion-reduce:animate-none`; `delay-2000` isn't a default Tailwind class.
- `:338`: "© 2025" hardcoded.

**Impact:** The brand jumps from blue at login to violet in the app, and the page carries 28 extra places to maintain.

**Recommended fix:**
- `bg-card/80`, `ring-border`, `text-foreground`, `text-muted-foreground`.
- CTA: `bg-primary hover:bg-primary/90 text-primary-foreground` (or move `--primary` to blue if blue is the intended brand).
- Add `motion-reduce:animate-none`.
- Copyright year: `new Date().getFullYear()`.

**Validation:** The login CTA matches in-app primary buttons. With "reduce motion" enabled, nothing pulses.

---

### UX-30: Navigation and IA rough edges (Low)

**Evidence**
- `Breadcrumps.tsx:144-170`: segments show raw Firestore IDs (e.g. `Home / Admin / Students / X8fk2…`), and intermediate links like `/teacher/class` don't exist. They hit `appRoutes.tsx:178` `path="*"`, which silently redirects home.
- `NotFoundPage.tsx:5`: placeholder (`<div>NotFoundPage</div>`) and unused.
- `AppSidebar.tsx:109`: active state uses exact match, so `/admin/students/:id` highlights nothing.
- Detail pages show two back buttons: Navbar `:53` plus a page-level back button.
- `Breadcrumps.tsx:149`: fixed `h-[50px]`.

**Impact:** Disorientation on detail pages; mistyped URLs bounce users with no explanation.

**Recommended fix:**
- Map known segments to labels ("Class", "Attendance"), render IDs as "Details", and render non-routable segments as `BreadcrumbPage` (not links).
- Give the 404 page a heading, a short message and a "Go to dashboard" button, and route `*` to it for signed-in users.
- Active state: `pathname === to || pathname.startsWith(to + '/')` (except the role root).
- Keep one back affordance.

**Validation:** On `/teacher/class/:id/attendance` the breadcrumbs are all valid. `/admin/nope` shows a 404.

---

### UX-31: Unused components with demo copy or broken styling (Low)

**Evidence:** Not imported anywhere:
- `components/charts/AreaChart.tsx` (copy "Area Chart", "total visitors", "Desktop" at `:43-45, :30-35`)
- `components/modals/basicAlert.tsx`
- `components/modals/selectAttendanceMethodModal.tsx` (`hover:bg-gray-900` at `:29, :36`, which makes text unreadable in light mode; it wraps buttons in `DialogDescription` at `:26`)
- `admin/classes/StudentListTable.tsx`
- `admin/components/AdminSummaryCards.tsx`
- `admin/components/EntityList.tsx`
- `teacher/TeacherClasses.tsx` (links teachers to `/admin/*` routes and reads `meta.teacher.name`)
- `pages/NotFoundPage.tsx`

**Impact:** These files inflate the hardcoded-colour counts and confuse contributors. Some look reusable but are broken.

**Recommended fix:** Delete them, or fix and adopt `BasicAlert` as the `ConfirmDialog` from UX-10 and `NotFoundPage` from UX-30.

**Validation:** `npm run build` and `npm run lint` pass. Grepping for each name finds no references.

---

### UX-32: Tickets are a demo masquerading as a feature (Medium)

**Evidence**
- `tickets/TicketsList.tsx:8` and `TicketRoute.tsx:14` load the local `ticketsData.ts`. Status changes are `// TODO: persist` (`Ticket.tsx:32`, `TicketRoute.tsx:19`) and are lost on navigation.
- `TicketsList.tsx:9, 61-65`: the `selected` inline panel is unreachable because nothing calls `setSelected` except `updateTicket`.
- `Ticket.tsx:42`: avatar is fetched from third-party `ui-avatars.com` (sends user names off-site) with no `alt`.
- `TicketRoute.tsx:23`: unstyled "Ticket not found".
- Light-only chips (UX-27).

**Impact:** Admins resolve tickets, the action appears to work, and then it reverts.

**Recommended fix:** Until there's a backend, label the page "Sample data" and disable the status buttons, or persist to a Firestore `tickets` collection. Use `AvatarFallback` initials only (no third-party request). Remove the dead `selected` panel. Style the not-found state like the other pages.

**Validation:** Change a ticket's status, go back and return: the status persists, or the buttons are clearly disabled.

---

## Small and safe fixes (a few lines in one file)

| ID | File | Change |
|---|---|---|
| UX-05 | `pages/LoginPage.tsx` | Role card `div` → `button type="button"` + focus ring; drop the nested invisible button |
| UX-06 | `pages/LoginPage.tsx` | `href="#"` → `Button variant="link"` calling `resetPassword(email)` + toasts (or remove) |
| UX-07 | `appRoutes.tsx` | `/signup` route → `<Navigate to="/login" replace />` |
| UX-08 | `components/layout/AppSidebar.tsx` | Footer `onClick` → `await logout()` |
| UX-12 | `admin/teachers/AdminTeacherDetail.tsx` | Fix the 4 `StatCard` props; split loading vs not-found |
| UX-13 | `Navbar.tsx` (then each listed file) | Add `aria-label` to icon-only buttons |
| UX-01 | `ClassList.tsx`, `TeachersList.tsx`, `ClassCard.tsx`, `TeacherCard.tsx`, `TeacherClassOverview.tsx`, `StudentList.tsx` | `text-white`/`text-slate-*` → `text-foreground`/`text-muted-foreground` (2–4 lines each) |
| UX-26 (part) | `components/layout/AppLayout.tsx` | `h-full` → `flex-1 min-h-0` on `main` |
| UX-26 (part) | `admin/teachers/WeeklySchedule.tsx` | Fix the flatten order (1 line) |
| UX-18 | `ClassList.tsx`, `TeachersList.tsx`, `GenericTable.tsx` | Empty-state block / "No results" text |
| UX-19 | `App.tsx`, `appRoutes.tsx` | Import the themed Toaster; `toast.error` → `dangerToast` (check the `hsl()` wrap in `ui/sonner.tsx`) |
| UX-22 | `StudentAttendanceHistory.tsx` | `aria-label` on 2 selects; `aria-label` on pager buttons |
| UX-23 | `teacher/ClassDetail.tsx` | `aria-label` + `aria-pressed` on P/A/L buttons |
| UX-09 | `teacher/ClassDetail.tsx` | try/catch + `successToast`/`dangerToast` + await in both save paths (~15 lines) |
| UX-15 | each picker file | `className="hidden"` → `sr-only` + `focus-within:ring` on the label |

Larger or cross-cutting work: UX-02 (shared status palette), UX-03/04 (token migration across about 20 files), UX-10 (ConfirmDialog), UX-11 (remove mock data), UX-17 (state pattern), UX-20 (role-aware profile save), UX-32 (tickets backend).

---

## Out-of-scope observations (not design, noted for the relevant owner)

- `LoginPage.tsx:57-62` ships guest credentials in the client bundle, including what looks like a personal email address for the guest student account.
- Dates are computed with `toISOString()` (UTC) in `AttendanceOverview.tsx:63` and `ClassDetail.tsx:46`, contrary to the `en-CA` local-date convention in AGENT.md. Records made before 05:30 IST land on the previous day.
- `ClassDetail.tsx:66` hardcodes `teacherId = "T001"`.
- `TeachersList.tsx:85` sets the default teacher password `teacher123` (see UX-21).
