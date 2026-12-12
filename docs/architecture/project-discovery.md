# Project discovery — Attendify

Captured 2026-11-22 on branch `fixes/23-may` (HEAD `fbe9249`, working tree clean before this work). The detailed codebase map is in `AGENT.md`; this file records what was verified and the facts that matter for tooling.

## What it is
A school attendance SPA with three roles (admin, teacher, student). Attendance is marked manually or by face recognition on a class photo (face-api.js running in the browser). There's no custom backend: the browser talks directly to Firebase.

## Stack (verified from manifests)
| Area | Detail |
|---|---|
| Frontend | React 18.3, TypeScript ~5.6 (strict), Vite 6, React Router 7.6 |
| UI | Tailwind 3.4 + shadcn/ui (Radix), next-themes, lucide, recharts, TanStack Table, sonner |
| Data | Firebase JS SDK 12: Auth + Firestore on project `attendify-3`, Storage on a **second** Firebase app/project `core-sfh` |
| ML | face-api.js 0.22 with model weights in `public/models` (~15 MB) |
| Cloud Functions | `functions/`: one HTTPS function `attendifyUploadFile` (firebase-functions 5, firebase-admin 12, busboy 1.6, Node 18 engine). `.firebaserc` default project is `core-sfh`. The client does **not** call it. |
| Hosting | `public/_redirects` (Netlify-style SPA rewrite). No hosting section in `firebase.json`. |
| Tooling | Node 24 / npm 11 locally, Java 22 (for Firebase emulators) |

## Entry points
`index.html` → `src/main.tsx` → `src/App.tsx` (Router, ThemeProvider, Toaster) → `src/appRoutes.tsx` (auth resolution plus all routes) → role layouts under `src/features/dashboard/{admin,teacher,student}`.

## Security-relevant architecture facts
- Role selection is client-side: the login page stores the chosen role in `localStorage.attendify_role`, and `appRoutes` loads `admins|teachers|students/{uid}`. There are no custom claims.
- **There are no Firestore or Storage security rules in the repo.** They exist only in the Firebase console and are unknown. A version-controlled draft is being added in `firestore.rules`.
- The Storage Firebase app is never signed in, so writes to `core-sfh` must be anonymous.
- Environment: `.env` (`VITE_FIREBASE_*`, `VITE_FIREBASE_CORE_*`) and `functions/.env` are gitignored and untracked. Their values are not reproduced here.

## Scripts (before this work)
`dev`, `build` (`vite build`, no typecheck), `lint`, `preview`. There was no test runner and no tests.

## Baseline quality gates (before changes)
| Gate | Result |
|---|---|
| `tsc -b` | **24 errors** (the build never type-checks, so they went unnoticed) |
| `eslint .` | 12 errors, 4 warnings |
| `vite build` | passes; one JS chunk of 2.23 MB (589 kB gzip), with no code splitting |
| tests | none |
| `npm audit --omit=dev` | root: 3 critical / 13 high; functions: 3 critical / 7 high (see SEC-11) |

## Existing AI configuration found
`AGENT.md` (detailed orientation guide, kept as the codebase map), `.claude/settings.local.json` (two personal allow rules), and global user rules in `~/.claude/CLAUDE.md` (graph-first search, no commits or pushes, no AI attribution). There was no `CLAUDE.md` or `AGENTS.md` in the repo.
