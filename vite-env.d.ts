/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY: string;
  readonly VITE_FIREBASE_AUTH_DOMAIN: string;
  readonly VITE_FIREBASE_PROJECT_ID: string;
  readonly VITE_FIREBASE_APP_ID: string;
  readonly VITE_FIREBASE_STORAGE_BUCKET: string;
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID: string;
  readonly VITE_SUPABASE_KEY: string;
  // Optional public demo logins (see docs/demo-accounts.md). Leave unset to hide the demo buttons.
  readonly VITE_DEMO_ADMIN_EMAIL?: string;
  readonly VITE_DEMO_TEACHER_EMAIL?: string;
  readonly VITE_DEMO_STUDENT_EMAIL?: string;
  readonly VITE_DEMO_PASSWORD?: string;
  // add more env vars here if needed
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
