// @vitest-environment node
// End-to-end check of setup.mjs against the Auth + Firestore emulators. Run: npm run test:demo
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { deleteApp, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { main } from './setup.mjs';

const PROJECT = 'demo-attendify';
const FS_HOST = process.env.FIRESTORE_EMULATOR_HOST;
const AUTH_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST;
if (!FS_HOST || !AUTH_HOST) throw new Error('Run via `npm run test:demo` (needs the Firestore and Auth emulators).');

const app = initializeApp({ projectId: PROJECT }, 'demo-setup-test');
const db = getFirestore(app);
const auth = getAuth(app);
const quiet = () => {};
const env = (extra = {}) => ({ FIRESTORE_EMULATOR_HOST: FS_HOST, FIREBASE_AUTH_EMULATOR_HOST: AUTH_HOST, ...extra });
const run = (flags = [], extra = {}) => main(['--project', PROJECT, '--days', '5', ...flags], quiet, env(extra));

async function clearEmulators() {
  for (const url of [
    `http://${FS_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`,
    `http://${AUTH_HOST}/emulator/v1/projects/${PROJECT}/accounts`,
  ]) {
    const res = await fetch(url, { method: 'DELETE' });
    if (!res.ok) throw new Error(`Could not clear emulator: ${res.status}`);
  }
}

const count = async (q) => (await q.get()).size;

// Signs in through the Auth emulator's REST API, like the web app does.
async function canSignIn(email, password) {
  const res = await fetch(`http://${AUTH_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  return res.ok;
}
const demoAttendance = () => db.collection('attendance').where('classId', 'in', ['demo-class-10a', 'demo-class-10b']);

describe('demo setup (emulators)', { timeout: 60000 }, () => {
  beforeEach(clearEmulators);
  afterAll(() => deleteApp(app));

  it('dry run checks and plans but writes nothing (no password needed)', async () => {
    const result = await run();
    expect(result.applied).toBe(false);
    expect(result.accounts.map((a) => a.action)).toEqual(['create', 'create', 'create']);
    expect((await auth.listUsers()).users).toHaveLength(0);
    expect(await count(db.collection('demoAccounts'))).toBe(0);
  });

  it('refuses to apply without a strong enough DEMO_PASSWORD', async () => {
    await expect(run(['--apply'])).rejects.toThrow(/DEMO_PASSWORD/);
    await expect(run(['--apply'], { DEMO_PASSWORD: 'short' })).rejects.toThrow(/DEMO_PASSWORD/);
  });

  it('--apply creates the logins, profiles, markers, classes and sample attendance', async () => {
    const result = await run(['--apply'], { DEMO_PASSWORD: 'demo-pass-1' });

    expect(result.applied).toBe(true);
    expect(await canSignIn('demo-admin@example.com', 'demo-pass-1')).toBe(true);
    expect(await canSignIn('demo-student@example.com', 'demo-pass-1')).toBe(true);
    for (const uid of ['demo-admin', 'demo-teacher', 'demo-student']) {
      const user = await auth.getUser(uid);
      expect(user.disabled).toBe(false);
      expect((await db.doc(`demoAccounts/${uid}`).get()).exists).toBe(true);
    }
    expect((await db.doc('admins/demo-admin').get()).data()).toMatchObject({ role: 'admin' });
    expect((await db.doc('classes/demo-class-10a').get()).data()).toMatchObject({ teacherId: 'demo-teacher' });
    expect(await count(demoAttendance())).toBe(result.data.summary.attendanceRecords);
    const sample = (await demoAttendance().limit(1).get()).docs[0].data();
    expect(sample.markedAt).toBeDefined();
  });

  it('re-running resets passwords, re-enables accounts and wipes visitor attendance, leaving other data alone', async () => {
    await run(['--apply'], { DEMO_PASSWORD: 'demo-pass-1' });
    await auth.updateUser('demo-teacher', { disabled: true, displayName: 'vandalised' });
    await db.collection('attendance').add({ studentId: 'demo-student', classId: 'demo-class-10a', date: '2099-01-01', status: 'Absent' });
    await db.doc('attendance/real-1').set({ studentId: 'real', classId: 'real-class', date: '2026-01-01', status: 'Present' });
    await db.doc('students/real').set({ role: 'student', userName: 'Real Student' });

    const result = await run(['--apply'], { DEMO_PASSWORD: 'demo-pass-2' });

    expect(result.accounts.map((a) => a.action)).toEqual(['update', 'update', 'update']);
    expect(result.removedAttendance).toBe(result.data.summary.attendanceRecords + 1);
    const teacher = await auth.getUser('demo-teacher');
    expect(teacher.disabled).toBe(false);
    expect(teacher.displayName).toBe('Demo Teacher');
    expect(await canSignIn('demo-teacher@example.com', 'demo-pass-2')).toBe(true);
    expect(await canSignIn('demo-teacher@example.com', 'demo-pass-1')).toBe(false);
    expect(await count(demoAttendance())).toBe(result.data.summary.attendanceRecords);
    expect((await db.doc('attendance/real-1').get()).exists).toBe(true);
    expect((await db.doc('students/real').get()).exists).toBe(true);
  });

  it('stops before writing anything when a demo email belongs to someone else', async () => {
    await auth.createUser({ uid: 'someone-else', email: 'taken@example.com', password: 'whatever1' });

    await expect(run(['--apply', '--teacher-email', 'taken@example.com'], { DEMO_PASSWORD: 'demo-pass-1' }))
      .rejects.toThrow(/conflict/);
    expect((await auth.listUsers()).users.map((u) => u.uid)).toEqual(['someone-else']);
    expect(await count(db.collection('demoAccounts'))).toBe(0);
  });
});
