# System architecture

Read `AGENT.md` for module-level detail (directory tree, routes, collections, util functions). This page covers the runtime picture and its trust boundaries.

```
 Browser (React SPA, all business logic)
 ├─ Firebase app "[DEFAULT]" ──► Auth + Firestore (project attendify-3)
 │     collections: admins / teachers / students / classes / attendance
 ├─ Firebase app "user-creation" ─► Auth only (admin creates users without losing session)
 ├─ Firebase app "storage-app" ──► Storage bucket (project core-sfh), NOT signed in
 └─ face-api.js + /public/models ─► in-browser face detection and recognition

 Cloud Function attendifyUploadFile (deployed to core-sfh) ─► unused by the client
```

## Data flow
- **Sign-in:** the user picks a role tile, which writes `localStorage.attendify_role`. Then `signInWithEmailAndPassword` runs, `onAuthStateChanged` fires in `appRoutes.tsx`, the app loads `{role}s/{uid}` and caches it in `localStorage.user`, and `PrivateRoute` checks `user.role`.
- **Pages:** most pages read the cached user via `getCachedUser()` and then query Firestore directly through `src/firebase/*Utils.ts`.
- **Attendance:** a teacher opens `/teacher/class/:id/attendance`. It is marked manually or via face recognition, then upserted into `attendance` as `{studentId, classId, date: local YYYY-MM-DD, status}`.
- **Face recognition:** student profile and face photos (Storage URLs) are fetched as blobs and turned into descriptors. Faces are detected in the uploaded class photo and matched with a threshold of 0.55.

## Trust boundaries
1. **Browser to Firestore.** Every authorization decision the UI makes can be bypassed by calling the SDK directly, so only Firestore rules protect data. A draft is in `firestore.rules`, see `docs/security/firestore-rules.md`.
2. **Browser to Storage (core-sfh).** Writes are unauthenticated, and the bucket is shared with other "core" apps. This is a blocked design decision (see `plans/BLOCKERS.md`).
3. **Admin-only operations run client-side.** Account creation uses the secondary app with a client-side sign-up, so public sign-up must be enabled in Firebase Auth.

## Known architectural debt
See `docs/audits/architecture-audit.md`.
