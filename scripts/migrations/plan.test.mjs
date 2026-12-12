// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  buildMigrationPlan,
  dayInTimeZone,
  planAttendanceClassIdBackfill,
  planDuplicateMerge,
  planPasswordScrub,
  planTeacherIdBackfill,
  planUtcDateFixes,
} from './plan.mjs';

const doc = (id, data, extra = {}) => ({ id, data, ...extra });
const ref = (id) => ({ id, isAttendanceMarkedForToday: false, completed: false });

describe('planTeacherIdBackfill', () => {
  it('sets teacherId from the single teacher that lists the class', () => {
    const { operations, conflicts } = planTeacherIdBackfill(
      [doc('c1', { className: 'A' })],
      [doc('t1', { classes: [ref('c1')] }), doc('t2', { classes: [ref('c9')] })]
    );
    expect(operations).toEqual([expect.objectContaining({ op: 'update', collection: 'classes', id: 'c1', set: { teacherId: 't1' } })]);
    expect(conflicts).toEqual([]);
  });

  it('accepts legacy string entries in teacher.classes', () => {
    const { operations } = planTeacherIdBackfill([doc('c1', {})], [doc('t1', { classes: ['c1'] })]);
    expect(operations[0].set).toEqual({ teacherId: 't1' });
  });

  it('reports unclaimed and ambiguous classes without writing', () => {
    const { operations, conflicts } = planTeacherIdBackfill(
      [doc('lonely', {}), doc('shared', {})],
      [doc('t1', { classes: [ref('shared')] }), doc('t2', { classes: [ref('shared')] })]
    );
    expect(operations).toEqual([]);
    expect(conflicts.map((c) => [c.id, c.type])).toEqual([
      ['lonely', 'teacherId-unclaimed'],
      ['shared', 'teacherId-ambiguous'],
    ]);
  });

  it('keeps an existing teacherId and only reports a mismatch', () => {
    const { operations, conflicts } = planTeacherIdBackfill(
      [doc('c1', { teacherId: 't1' })],
      [doc('t2', { classes: [ref('c1')] })]
    );
    expect(operations).toEqual([]);
    expect(conflicts[0]).toMatchObject({ type: 'teacherId-mismatch', detail: { teacherId: 't1', alsoClaimedBy: ['t2'] } });
  });
});

describe('planAttendanceClassIdBackfill', () => {
  it("fills a missing classId from the student's classId", () => {
    const { operations } = planAttendanceClassIdBackfill(
      [doc('a1', { studentId: 's1', date: '2026-11-20', status: 'Present' }), doc('a2', { studentId: 's1', classId: 'cX', date: '2026-11-20', status: 'Present' })],
      [doc('s1', { classId: 'c1' })]
    );
    expect(operations).toEqual([expect.objectContaining({ id: 'a1', set: { classId: 'c1' } })]);
  });

  it('reports records whose student has no class', () => {
    const { operations, conflicts } = planAttendanceClassIdBackfill([doc('a1', { studentId: 'ghost' })], []);
    expect(operations).toEqual([]);
    expect(conflicts[0]).toMatchObject({ type: 'attendance-classId-unknown', id: 'a1' });
  });
});

describe('planUtcDateFixes', () => {
  it('computes the calendar day in a timezone', () => {
    expect(dayInTimeZone('2026-11-21T20:00:00.000Z', 'Asia/Kolkata')).toBe('2026-11-22'); // 01:30 IST
    expect(dayInTimeZone('2026-11-21T20:00:00.000Z', 'UTC')).toBe('2026-11-21');
  });

  it('re-keys a record whose date is the UTC day of its createTime but not the local day', () => {
    const rec = doc('a1', { date: '2026-11-21' }, { createTime: '2026-11-21T20:00:00.000Z' }); // marked 01:30 IST on 22 Nov
    const { operations } = planUtcDateFixes([rec], { timeZone: 'Asia/Kolkata' });
    expect(operations).toEqual([expect.objectContaining({ id: 'a1', set: { date: '2026-11-22' } })]);
  });

  it('leaves correct local dates and back-dated records alone', () => {
    const daytime = doc('ok', { date: '2026-11-22' }, { createTime: '2026-11-22T06:00:00.000Z' });
    const backdated = doc('old', { date: '2026-11-01' }, { createTime: '2026-11-21T20:00:00.000Z' });
    const noTime = doc('nt', { date: '2026-11-21' });
    expect(planUtcDateFixes([daytime, backdated, noTime], { timeZone: 'Asia/Kolkata' }).operations).toEqual([]);
  });
});

describe('planDuplicateMerge', () => {
  it('keeps the most recently updated record and deletes the others', () => {
    const base = { studentId: 's1', classId: 'c1', date: '2026-11-20' };
    const { operations } = planDuplicateMerge([
      doc('old', { ...base, status: 'Absent' }, { updateTime: '2026-11-20T08:00:00.000Z' }),
      doc('new', { ...base, status: 'Present' }, { updateTime: '2026-11-20T09:00:00.000Z' }),
      doc('other', { ...base, classId: 'c2', status: 'Present' }, { updateTime: '2026-11-20T09:00:00.000Z' }),
    ]);
    expect(operations).toEqual([expect.objectContaining({ op: 'delete', id: 'old' })]);
  });
});

describe('planPasswordScrub', () => {
  it('removes password fields wherever they exist', () => {
    const { operations } = planPasswordScrub({
      teachers: [doc('t1', { password: 'x' }), doc('t2', {})],
      students: [doc('s1', { password: '' })],
    });
    expect(operations.map((o) => [o.collection, o.id, o.deleteFields])).toEqual([
      ['teachers', 't1', ['password']],
      ['students', 's1', ['password']],
    ]);
  });
});

describe('buildMigrationPlan', () => {
  const snapshot = () => ({
    classes: [doc('c1', { className: 'A' })],
    teachers: [doc('t1', { classes: [ref('c1')], password: 'teacher123' })],
    students: [doc('s1', { classId: 'c1' })],
    attendance: [
      // Legacy record without classId, written at 01:30 IST with the UTC day...
      doc('legacy', { studentId: 's1', date: '2026-11-21', status: 'Absent' }, { createTime: '2026-11-21T20:00:00.000Z', updateTime: '2026-11-21T20:00:00.000Z' }),
      // ...and the same day re-marked later by the fixed code.
      doc('fixed', { studentId: 's1', classId: 'c1', date: '2026-11-22', status: 'Present' }, { createTime: '2026-11-22T06:00:00.000Z', updateTime: '2026-11-22T06:00:00.000Z' }),
    ],
  });

  it('dry plan without --fix-utc-dates only reports UTC candidates', () => {
    const plan = buildMigrationPlan(snapshot());
    expect(plan.summary).toMatchObject({
      classesTeacherIdBackfilled: 1,
      attendanceClassIdBackfilled: 1,
      utcDatesFixed: 0,
      utcDateCandidatesReportedOnly: 1,
      duplicateAttendanceDeleted: 0,
      passwordFieldsRemoved: 1,
    });
    expect(plan.operations.find((o) => o.id === 'legacy')).toMatchObject({ set: { classId: 'c1' } });
  });

  it('with --fix-utc-dates the re-keyed record becomes a duplicate and the older one is deleted', () => {
    const plan = buildMigrationPlan(snapshot(), { fixUtcDates: true });
    expect(plan.summary).toMatchObject({ utcDatesFixed: 1, duplicateAttendanceDeleted: 1 });
    // The legacy doc is deleted, so its pending updates are dropped rather than written.
    const legacyOps = plan.operations.filter((o) => o.id === 'legacy');
    expect(legacyOps).toEqual([expect.objectContaining({ op: 'delete' })]);
    expect(plan.operations.find((o) => o.id === 'fixed')).toBeUndefined();
  });

  it('merges several updates to the same doc into one write', () => {
    const plan = buildMigrationPlan({
      teachers: [doc('t1', { password: 'x' })],
      students: [],
      attendance: [doc('a1', { studentId: 's1', date: '2026-01-01', status: 'Present' }, { createTime: '2026-01-01T06:00:00.000Z' })],
    });
    expect(plan.operations.filter((o) => o.collection === 'teachers')).toHaveLength(1);
    expect(plan.conflicts).toEqual([expect.objectContaining({ type: 'attendance-classId-unknown' })]);
  });

  it('produces no writes for already-clean data', () => {
    const plan = buildMigrationPlan({
      classes: [doc('c1', { teacherId: 't1' })],
      teachers: [doc('t1', { classes: [ref('c1')] })],
      students: [doc('s1', { classId: 'c1' })],
      attendance: [doc('a1', { studentId: 's1', classId: 'c1', date: '2026-11-22', status: 'Present' }, { createTime: '2026-11-22T06:00:00.000Z' })],
    });
    expect(plan.operations).toEqual([]);
    expect(plan.conflicts).toEqual([]);
  });
});
