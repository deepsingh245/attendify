import { useSyncExternalStore } from 'react';
import { toast } from 'sonner';

/**
 * Public demo ("guest") accounts. They are marked by a demoAccounts/{uid} doc, which the
 * Firestore rules use to make them read-only (the demo teacher may still mark attendance
 * in their own class). This module only mirrors that in the UI: it is not the security
 * boundary, the rules are.
 */

export type DemoRole = 'admin' | 'teacher' | 'student';
export type DemoAccount = { role: DemoRole; email: string; password: string };

export const DEMO_ACCOUNTS_COLLECTION = 'demoAccounts';
export const DEMO_READ_ONLY_MESSAGE = "This is a read-only demo account, so changes aren't saved.";

/**
 * Demo logins offered on the login page. They come from build-time env vars, so no
 * credentials live in git. They are public by design once the app is deployed.
 */
export function getDemoAccounts(env: Record<string, unknown> = import.meta.env): DemoAccount[] {
  const password = typeof env.VITE_DEMO_PASSWORD === 'string' ? env.VITE_DEMO_PASSWORD : '';
  if (!password) return [];
  const roles: [DemoRole, unknown][] = [
    ['admin', env.VITE_DEMO_ADMIN_EMAIL],
    ['teacher', env.VITE_DEMO_TEACHER_EMAIL],
    ['student', env.VITE_DEMO_STUDENT_EMAIL],
  ];
  return roles
    .filter((entry): entry is [DemoRole, string] => typeof entry[1] === 'string' && entry[1].trim() !== '')
    .map(([role, email]) => ({ role, email: email.trim(), password }));
}

// ---------------------------------------------------------------------------
// Current session
// ---------------------------------------------------------------------------

let demoRole: DemoRole | null = null;
let lastBlockedAt = 0;
const listeners = new Set<() => void>();

/** Called by appRoutes after resolving the profile: the demo role, or null for a normal user. */
export function setDemoSession(role: DemoRole | null) {
  if (role === demoRole) return;
  demoRole = role;
  lastBlockedAt = 0;
  listeners.forEach((notify) => notify());
}

export const getDemoRole = () => demoRole;
export const isDemoSession = () => demoRole !== null;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** React hook: the demo role of the signed-in user, or null. */
export function useDemoRole(): DemoRole | null {
  return useSyncExternalStore(subscribe, getDemoRole, getDemoRole);
}

export class DemoReadOnlyError extends Error {
  readonly code = 'demo/read-only';
  constructor() {
    super(DEMO_READ_ONLY_MESSAGE);
    this.name = 'DemoReadOnlyError';
  }
}

/**
 * Throws DemoReadOnlyError (and shows one explanatory toast) when a demo session tries a
 * write the rules would reject. `collection` is the Firestore collection being written;
 * omit it for non-Firestore writes (Storage uploads, creating Auth users).
 */
export function assertWritable(collection?: string) {
  if (demoRole === null) return;
  if (demoRole === 'teacher' && collection === 'attendance') return;
  lastBlockedAt = Date.now();
  toast.info(DEMO_READ_ONLY_MESSAGE, { id: 'demo-read-only', position: 'top-center' });
  throw new DemoReadOnlyError();
}

/**
 * True right after a demo write was blocked. Lets the generic "Failed to save" error toast
 * stay quiet, since the demo toast already explains what happened.
 */
export function wasJustBlockedByDemo(windowMs = 2000) {
  return demoRole !== null && Date.now() - lastBlockedAt < windowMs;
}
