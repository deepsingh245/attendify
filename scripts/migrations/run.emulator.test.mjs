// @vitest-environment node
// End-to-end check of run.mjs against the Firestore emulator. Run: npm run test:migrations
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deleteApp, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { main } from './run.mjs';

const PROJECT = 'demo-attendify';
const HOST = process.env.FIRESTORE_EMULATOR_HOST;
if (!HOST) throw new Error('FIRESTORE_EMULATOR_HOST is not set: run via `npm run test:migrations`.');

const app = initializeApp({ projectId: PROJECT }, 'migration-test-seed');
const db = getFirestore(app);
const outDir = mkdtempSync(join(tmpdir(), 'attendify-migration-'));
const quiet = () => {};
const run = (...flags) => main(['--project', PROJECT, '--out', outDir, ...flags], quiet);

async function clearEmulator() {
  const res = await fetch(`http://${HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  if (!res.ok) throw new Error(`Could not clear emulator: ${res.status}`);
}

async function seed() {
  await db.doc('classes/c1').set({ className: 'A' }); // missing teacherId
  await db.doc('classes/c2').set({ className: 'B' }); // nobody claims it -> conflict
  await db.doc('teachers/t1').set({
    role: 'teacher',
    classes: [{ id: 'c1', isAttendanceMarkedForToday: false, completed: false }],
    password: 'teacher123',
  });
  await db.doc('students/s1').set({ role: 'student', classId: 'c1' });
  await db.doc('attendance/a1').set({ studentId: 's1', date: '2020-01-01', status: 'Present' }); // missing classId
  await db.doc('attendance/a2').set({ studentId: 's1', classId: 'c1', date: '2020-01-02', status: 'Absent' });
  await db.doc('attendance/a3').set({ studentId: 's1', classId: 'c1', date: '2020-01-02', status: 'Present' }); // newer duplicate
}

const data = async (path) => (await db.doc(path).get()).data();
const exists = async (path) => (await db.doc(path).get()).exists;

describe('migration runner (emulator)', { timeout: 60000 }, () => {
  beforeEach(async () => {
    await clearEmulator();
    await seed();
  });

  afterAll(async () => {
    await deleteApp(app);
    rmSync(outDir, { recursive: true, force: true });
  });

  it('dry run reports the plan and writes nothing', async () => {
    const { plan, reportPath, written } = await run();

    expect(written).toBe(0);
    expect(plan.summary).toMatchObject({
      classesTeacherIdBackfilled: 1,
      attendanceClassIdBackfilled: 1,
      duplicateAttendanceDeleted: 1,
      passwordFieldsRemoved: 1,
      conflicts: 1,
    });
    expect(JSON.parse(readFileSync(reportPath, 'utf8')).mode).toBe('dry-run');

    expect((await data('classes/c1')).teacherId).toBeUndefined();
    expect((await data('teachers/t1')).password).toBe('teacher123');
    expect(await exists('attendance/a2')).toBe(true);
  });

  it('--apply fixes the data, and a second run has nothing left to do', async () => {
    const { written } = await run('--apply');
    expect(written).toBe(4);

    expect((await data('classes/c1')).teacherId).toBe('t1');
    expect((await data('classes/c2')).teacherId).toBeUndefined(); // conflict: left for a human
    expect(await data('teachers/t1')).not.toHaveProperty('password');
    expect((await data('attendance/a1')).classId).toBe('c1');
    expect(await exists('attendance/a2')).toBe(false); // older duplicate removed
    expect((await data('attendance/a3')).status).toBe('Present');

    const again = await run();
    expect(again.plan.operations).toEqual([]);
  });

  it('refuses to run without an explicit project', async () => {
    await expect(main(['--out', outDir], quiet)).rejects.toThrow(/--project/);
  });
});
