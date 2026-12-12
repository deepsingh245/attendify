# Public demo accounts

Attendify is a portfolio project, so visitors need to get in and look around without an invitation. The login page can offer three one-click logins: **Demo Admin**, **Demo Teacher** and **Demo Student**. They replace the old hardcoded guest logins, which were full accounts whose passwords sat in the source code.

## What a visitor can do

| Demo login | Sees in the app | Can change |
|---|---|---|
| Demo Admin | Every admin page and all data in the project | Nothing |
| Demo Teacher | Its two demo classes and their students | Attendance for those two classes only |
| Demo Student | Its own classes, attendance and profile | Nothing |

When a demo user tries anything else, one notice appears: *"This is a read-only demo account, so changes aren't saved."* A banner at the top of every page says they're in demo mode.

## How it's protected

1. **The real boundary is the Firestore rules.** A login is a demo login when `demoAccounts/{uid}` exists. For those logins the rules (`firestore.rules`, `isDemo()`) deny every write. The one exception is a demo teacher marking attendance for a class whose `teacherId` is itself. Nobody can create or delete `demoAccounts` docs from the browser; only the setup script can (Admin SDK). Tests: `tests/rules/demo.test.ts`.
2. **The app mirrors the rules, as a courtesy:**
   - `src/lib/demo.ts` stops demo writes in the data layer (`firebaseUtils`, `firebaseStorageUtils`) before they reach Firebase, and shows the friendly notice.
   - `DemoBanner` shows the banner.
   - `appRoutes` reads the marker after sign-in.
3. **No passwords in git.** The login buttons read `VITE_DEMO_*` env vars at build time. Once you deploy, those values are in the public JavaScript. That's intended: anyone may log in, and the rules decide what they can do.

> **Important:** read-only only holds once the repo's `firestore.rules` are **deployed** (B-02). Until then the live project runs whatever rules are in the Firebase console, and the in-app guard is only a courtesy that DevTools can bypass. Don't publish the demo buttons before the rules deploy.

## Create the demo accounts

You need:
- a service-account key for `attendify-3` (Firebase console → Project settings → Service accounts → Generate new private key; keep it outside the repo);
- a demo password of at least 8 characters, used by all three accounts. Treat it as public: it ends up in the site's code.

### 1. Dry run
Checks for conflicts and changes nothing:
```bash
GOOGLE_APPLICATION_CREDENTIALS=/path/to/sa.json npm run demo:setup -- --project attendify-3
```
It lists the three accounts and whether each will be created or updated, plus how many classes, students and attendance records it will write. If an email already belongs to another user, it stops and tells you which. Pick another email with `--admin-email`, `--teacher-email` or `--student-email`.

### 2. Apply
```bash
DEMO_PASSWORD='choose-a-demo-password' GOOGLE_APPLICATION_CREDENTIALS=/path/to/sa.json \
  npm run demo:setup -- --project attendify-3 --apply
```
This creates:

| What | Details |
|---|---|
| Auth users | `demo-admin`, `demo-teacher` and `demo-student` (fixed uids; emails default to `demo-<role>@example.com`) |
| Profiles | Their profile docs, plus `demoAccounts/{uid}` markers |
| Classes | Two classes, `Demo 10-A` and `Demo 10-B`, taught by the demo teacher |
| Students | 11 fictional students; the first one is the demo student |
| Attendance | 15 past school days of sample attendance |

### 3. Show the buttons
Add these to `.env` for local use, and to your host's build environment variables (e.g. Netlify → Site settings → Environment variables):
```
VITE_DEMO_ADMIN_EMAIL=demo-admin@example.com
VITE_DEMO_TEACHER_EMAIL=demo-teacher@example.com
VITE_DEMO_STUDENT_EMAIL=demo-student@example.com
VITE_DEMO_PASSWORD=<the DEMO_PASSWORD you used>
```
Rebuild or redeploy. Leave the variables unset to hide the buttons. A role without an email gets no button.

## Reset the demo
Re-run step 2 whenever you like; it's safe to repeat. It:
- resets the three passwords;
- re-enables the accounts and restores their profiles;
- rebuilds the demo classes, students and attendance;
- wipes any attendance visitors added to the demo classes.

It only touches the fixed `demo-*` ids and the two demo classes.

Run it when:
- the demo data looks messy; or
- a demo login stops working. A visitor can change or delete their own Firebase Auth account through Firebase's REST API (rules can't prevent that), and a reset fixes it. To automate this, run the same command on a schedule, for example a weekly GitHub Action with the service account stored as a secret.

## Things to know
- **The demo logins can read like their role.** In the app the demo teacher only sees its demo classes. But anyone using the public credentials directly against Firebase can read everything that role can read: the demo admin and demo teacher can read **all** students, teachers and attendance in `attendify-3`, including the names and emails of non-demo users. Keep real people's data out of this project while the demo is public.
- **The demo teacher can only write attendance for demo students** (`demo-student`, `demo-student-NNN`) in its own demo classes. The rules check the student id, so the public credentials can't add records to real students.
- **Face recognition** needs reference photos, and the demo students have none, so recognition finds nobody. To show it off, upload stock or AI-generated faces to the demo students using your own (non-demo) admin account.
- **Uploads go to the shared `core-sfh` Storage bucket**, which has no login check (B-03). The demo blocks uploads in the app, but the bucket itself stays open until B-03 is resolved.
- **The old guest accounts are not demo accounts.** They are full accounts and their passwords are public in git history. Disable them in Firebase Console → Authentication (B-01). The old guest **admin** can still change everything.

## Tests
- `npm test`: `src/lib/demo.test.ts`, `src/firebase/demoGuard.test.ts`, `src/firebase/demoUtils.test.ts`, `src/components/layout/DemoBanner.test.tsx`, the demo cases in `LoginPage.test.tsx` and `appRoutes.test.tsx`, and `scripts/demo/plan.test.mjs`.
- `npm run test:rules`: `tests/rules/demo.test.ts`.
- `npm run test:demo`: runs the setup script end to end against the Auth and Firestore emulators. It checks dry run, apply, real sign-in, reset and conflicts.
