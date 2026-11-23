#!/usr/bin/env node
// Creates or resets the public demo ("guest") accounts and their sample school.
// DRY RUN by default: prints the plan and checks for conflicts, writes nothing.
//
//   DEMO_PASSWORD=<shared demo password> \
//   GOOGLE_APPLICATION_CREDENTIALS=/path/sa.json \
//   node scripts/demo/setup.mjs --project attendify-3 [--apply]
//
//   --apply                    create/reset the accounts and data
//   --admin-email <email>      (and --teacher-email, --student-email) override the default demo emails
//   --tz Asia/Kolkata          school timezone for the sample attendance dates
//   --days 15                  how many past school days of sample attendance
//
// Safe to re-run at any time: it resets the demo passwords, profiles, classes and the
// demo classes' attendance (including anything visitors marked). It only touches the
// fixed demo-* ids and the demo classes. The password is read from DEMO_PASSWORD so it
// never ends up in shell history or in the repo; it is never printed.
// Against the emulators, set FIRESTORE_EMULATOR_HOST and FIREBASE_AUTH_EMULATOR_HOST.

import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deleteApp, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { buildDemoData, DEFAULT_DEMO_EMAILS } from './plan.mjs';

const BATCH_LIMIT = 500;
const IN_LIMIT = 30;
const MIN_PASSWORD_LENGTH = 8;

export function parseArgs(argv) {
  const args = { apply: false, project: null, timeZone: 'Asia/Kolkata', days: 15, emails: { ...DEFAULT_DEMO_EMAILS } };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--apply') args.apply = true;
    else if (a === '--project') args.project = argv[++i];
    else if (a === '--tz') args.timeZone = argv[++i];
    else if (a === '--days') args.days = Number(argv[++i]);
    else if (a === '--admin-email') args.emails.admin = argv[++i];
    else if (a === '--teacher-email') args.emails.teacher = argv[++i];
    else if (a === '--student-email') args.emails.student = argv[++i];
    else throw new Error(`Unknown argument: ${a}`);
  }
  if (!args.project) throw new Error('--project <firebase-project-id> is required (no default, to avoid touching the wrong project)');
  if (!Number.isInteger(args.days) || args.days < 0 || args.days > 60) throw new Error('--days must be a whole number from 0 to 60');
  for (const [role, email] of Object.entries(args.emails)) {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email ?? '')) throw new Error(`Invalid --${role}-email: ${email}`);
  }
  return args;
}

const isNotFound = (err) => err?.code === 'auth/user-not-found';

/** For each demo account: 'create', 'update', or a conflict when its email belongs to another user. */
async function checkAccounts(auth, accounts) {
  const results = [];
  for (const account of accounts) {
    let existing = null;
    try {
      existing = await auth.getUser(account.uid);
    } catch (err) {
      if (!isNotFound(err)) throw err;
    }
    let owner = null;
    try {
      owner = await auth.getUserByEmail(account.email);
    } catch (err) {
      if (!isNotFound(err)) throw err;
    }
    const conflict = owner && owner.uid !== account.uid
      ? `${account.email} already belongs to another user (uid ${owner.uid}); choose another --${account.role}-email`
      : null;
    results.push({ ...account, action: existing ? 'update' : 'create', conflict });
  }
  return results;
}

async function commitInBatches(db, writes) {
  for (let i = 0; i < writes.length; i += BATCH_LIMIT) {
    const batch = db.batch();
    for (const write of writes.slice(i, i + BATCH_LIMIT)) write(batch);
    await batch.commit();
  }
}

export async function main(argv = process.argv.slice(2), log = console.log, env = process.env) {
  const args = parseArgs(argv);
  const password = env.DEMO_PASSWORD ?? '';
  if (args.apply && password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Set DEMO_PASSWORD (at least ${MIN_PASSWORD_LENGTH} characters) to apply.`);
  }

  const emulated = [env.FIRESTORE_EMULATOR_HOST, env.FIREBASE_AUTH_EMULATOR_HOST].filter(Boolean).join(', ');
  log(`Project: ${args.project}${emulated ? ` (emulators ${emulated})` : ''} | mode: ${args.apply ? 'APPLY' : 'dry run'}`);

  const data = buildDemoData({ emails: args.emails, timeZone: args.timeZone, days: args.days });
  const app = initializeApp({ projectId: args.project }, `attendify-demo-${Date.now()}`);
  try {
    const auth = getAuth(app);
    const db = getFirestore(app);

    const accounts = await checkAccounts(auth, data.accounts);
    for (const a of accounts) log(`  ${a.role.padEnd(7)} ${a.uid.padEnd(13)} ${a.email}  -> ${a.conflict ? `CONFLICT: ${a.conflict}` : a.action}`);
    log('Data:', data.summary);
    const conflicts = accounts.filter((a) => a.conflict);
    if (conflicts.length) throw new Error(`${conflicts.length} account conflict(s); nothing was written.`);

    if (!args.apply) {
      log('Dry run: nothing was written. Re-run with DEMO_PASSWORD set and --apply.');
      return { data, accounts, applied: false };
    }

    for (const a of accounts) {
      const props = { email: a.email, password, displayName: a.displayName, emailVerified: true, disabled: false };
      if (a.action === 'update') await auth.updateUser(a.uid, props);
      else await auth.createUser({ uid: a.uid, ...props });
    }

    // Reset the demo classes' attendance, including anything visitors marked.
    const stale = [];
    for (let i = 0; i < data.classIds.length; i += IN_LIMIT) {
      const snap = await db.collection('attendance').where('classId', 'in', data.classIds.slice(i, i + IN_LIMIT)).get();
      stale.push(...snap.docs.map((d) => d.ref));
    }
    await commitInBatches(db, stale.map((ref) => (batch) => batch.delete(ref)));

    const writes = [
      ...Object.entries(data.docs).map(([path, doc]) => (batch) => batch.set(db.doc(path), doc)),
      ...Object.entries(data.attendance).map(([path, doc]) => (batch) =>
        batch.set(db.doc(path), { ...doc, markedAt: FieldValue.serverTimestamp() })),
    ];
    await commitInBatches(db, writes);

    log(`Applied: ${accounts.length} account(s), removed ${stale.length} old demo attendance record(s), wrote ${writes.length} doc(s).`);
    log('Show the demo buttons on the login page by setting these build env vars (e.g. in .env and on your host):');
    log(`  VITE_DEMO_ADMIN_EMAIL=${args.emails.admin}`);
    log(`  VITE_DEMO_TEACHER_EMAIL=${args.emails.teacher}`);
    log(`  VITE_DEMO_STUDENT_EMAIL=${args.emails.student}`);
    log('  VITE_DEMO_PASSWORD=<the DEMO_PASSWORD you just used>');
    return { data, accounts, applied: true, removedAttendance: stale.length };
  } finally {
    await deleteApp(app);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err.message ?? err);
    process.exit(1);
  });
}
