// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { buildDemoData, DEMO_UIDS, localDateKey, previousSchoolDays } from './plan.mjs';

const NOW = new Date('2026-11-23T04:00:00Z'); // Monday 09:30 in Asia/Kolkata

describe('date helpers', () => {
  it('uses the school timezone for "today"', () => {
    const lateUtc = new Date('2026-11-22T20:00:00Z'); // already the 23rd in India, still the 22nd in New York
    expect(localDateKey(lateUtc, 'Asia/Kolkata')).toBe('2026-11-23');
    expect(localDateKey(lateUtc, 'America/New_York')).toBe('2026-11-22');
  });

  it('lists past weekdays only, oldest first, excluding today', () => {
    expect(previousSchoolDays('2026-11-23', 3)).toEqual(['2026-11-18', '2026-11-19', '2026-11-20']);
    expect(previousSchoolDays('2026-11-23', 0)).toEqual([]);
  });
});

describe('buildDemoData', () => {
  const data = buildDemoData({ now: NOW, days: 10 });

  it('creates the three demo logins with fixed uids and demo markers', () => {
    expect(data.accounts.map((a) => [a.role, a.uid])).toEqual([
      ['admin', 'demo-admin'], ['teacher', 'demo-teacher'], ['student', 'demo-student'],
    ]);
    for (const { uid, role } of data.accounts) expect(data.docs[`demoAccounts/${uid}`]).toMatchObject({ role });
    expect(data.docs['admins/demo-admin']).toMatchObject({ role: 'admin', id: 'demo-admin', email: 'demo-admin@example.com' });
  });

  it('gives profiles exactly the shape the app and rules expect', () => {
    expect(data.docs['teachers/demo-teacher']).toMatchObject({ role: 'teacher', id: 'demo-teacher', subject: 'Mathematics' });
    const student = data.docs['students/demo-student'];
    expect(student).toMatchObject({ role: 'student', id: 'demo-student', classId: 'demo-class-10a', classes: ['demo-class-10a'], rollNo: 1 });
    for (const [path, doc] of Object.entries(data.docs)) {
      expect(doc).not.toHaveProperty('password');
      if (path.startsWith('students/') || path.startsWith('teachers/') || path.startsWith('admins/')) {
        expect(doc.id).toBe(path.split('/')[1]);
      }
    }
  });

  it('assigns both classes to the demo teacher and lists every student in its class', () => {
    for (const classId of data.classIds) {
      const cls = data.docs[`classes/${classId}`];
      expect(cls.teacherId).toBe(DEMO_UIDS.teacher);
      for (const sid of cls.students) expect(data.docs[`students/${sid}`].classId).toBe(classId);
    }
    expect(data.summary).toMatchObject({ accounts: 3, classes: 2, students: 11, schoolDays: 10, attendanceRecords: 110 });
  });

  it('writes valid, deterministic attendance with upsert-style ids and no record for today', () => {
    const records = Object.entries(data.attendance);
    for (const [path, r] of records) {
      expect(path).toBe(`attendance/${r.classId}_${r.studentId}_${r.date}`);
      expect(['Present', 'Absent', 'Late', 'Leave']).toContain(r.status);
      expect(r.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(r.date < data.today).toBe(true);
      expect(Object.keys(r).sort()).toEqual(['classId', 'date', 'markedBy', 'status', 'studentId']);
    }
    expect(buildDemoData({ now: NOW, days: 10 }).attendance).toEqual(data.attendance);
    const present = records.filter(([, r]) => r.status === 'Present').length / records.length;
    expect(present).toBeGreaterThan(0.6);
  });

  it('only uses student ids that firestore.rules isDemoStudentId() accepts', () => {
    // The rules let the public demo teacher write attendance only for these ids.
    const rulesPattern = /^demo-student(-[0-9]+)?$/;
    const ids = Object.keys(data.docs).filter((p) => p.startsWith('students/')).map((p) => p.split('/')[1]);
    expect(ids).toHaveLength(11);
    for (const id of ids) expect(id).toMatch(rulesPattern);
  });

  it('uses custom emails when given', () => {
    const custom = buildDemoData({ now: NOW, emails: { admin: 'a@x.test', teacher: 't@x.test', student: 's@x.test' } });
    expect(custom.accounts.map((a) => a.email)).toEqual(['a@x.test', 't@x.test', 's@x.test']);
    expect(custom.docs['students/demo-student'].email).toBe('s@x.test');
  });
});
