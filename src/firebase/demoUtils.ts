import { DEMO_ACCOUNTS_COLLECTION } from '@/lib/demo';
import { getDocument } from './firebaseUtils';

/**
 * True when demoAccounts/{uid} exists, i.e. this login is a public demo account.
 * A failed read (offline, or rules that predate demo accounts) counts as "not demo":
 * the Firestore rules, not this flag, are what keep demo accounts read-only.
 */
export async function isDemoAccount(uid: string): Promise<boolean> {
  if (!uid) return false;
  try {
    const snap = await getDocument(DEMO_ACCOUNTS_COLLECTION, uid);
    return snap.exists();
  } catch (err) {
    console.warn('Could not check demo account status:', err);
    return false;
  }
}
