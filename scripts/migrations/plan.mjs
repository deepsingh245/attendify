// Pure migration planning for Attendify's Firestore data. No I/O here: run.mjs reads
// the collections, passes plain objects in, and executes the returned operations.
//
// Doc shape everywhere: { id, data, createTime?: ISO string, updateTime?: ISO string }
// Operation shape:      { op: 'update' | 'delete', collection, id, set?, deleteFields?, reason }

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

const nonEmpty = (v) => typeof v === 'string' && v.length > 0;

/** Ids of the classes listed in a legacy teacher.classes[] (items are {id} objects or strings). */
export function teacherClassIds(teacher) {
  const list = Array.isArray(teacher?.data?.classes) ? teacher.data.classes : [];
  return list.map((c) => (typeof c === 'string' ? c : c?.id)).filter(nonEmpty);
}

/**
 * (a) classes.teacherId backfill. The Firestore rules authorise attendance writes via
 * classes/{id}.teacherId, so every class a teacher uses must have it.
 */
export function planTeacherIdBackfill(classes, teachers) {
  const operations = [];
  const conflicts = [];
  for (const cls of classes) {
    const claimants = teachers.filter((t) => teacherClassIds(t).includes(cls.id)).map((t) => t.id);
    const current = cls.data?.teacherId;
    if (nonEmpty(current)) {
      const others = claimants.filter((id) => id !== current);
      if (others.length > 0) {
        conflicts.push({
          type: 'teacherId-mismatch', collection: 'classes', id: cls.id,
          detail: { teacherId: current, alsoClaimedBy: others },
          reason: 'class has a teacherId but other teachers list it in teacher.classes[]; teacherId kept (it is the source of truth)',
        });
      }
      continue;
    }
    if (claimants.length === 1) {
      operations.push({
        op: 'update', collection: 'classes', id: cls.id, set: { teacherId: claimants[0] },
        reason: `teacherId missing; set from teachers/${claimants[0]}.classes[]`,
      });
    } else {
      conflicts.push({
        type: claimants.length === 0 ? 'teacherId-unclaimed' : 'teacherId-ambiguous',
        collection: 'classes', id: cls.id, detail: { claimants },
        reason: claimants.length === 0
          ? 'class has no teacherId and no teacher lists it; assign a teacher in the admin UI'
          : 'several teachers list this class; pick one in the admin UI',
      });
    }
  }
  return { operations, conflicts };
}

/** (b) attendance.classId backfill from the student's primary classId. */
export function planAttendanceClassIdBackfill(attendance, students) {
  const byId = new Map(students.map((s) => [s.id, s]));
  const operations = [];
  const conflicts = [];
  for (const rec of attendance) {
    if (nonEmpty(rec.data?.classId)) continue;
    const classId = byId.get(rec.data?.studentId)?.data?.classId;
    if (nonEmpty(classId)) {
      operations.push({
        op: 'update', collection: 'attendance', id: rec.id, set: { classId },
        reason: `classId missing; set from students/${rec.data.studentId}.classId`,
      });
    } else {
      conflicts.push({
        type: 'attendance-classId-unknown', collection: 'attendance', id: rec.id,
        detail: { studentId: rec.data?.studentId ?? null },
        reason: 'record has no classId and its student has no classId',
      });
    }
  }
  return { operations, conflicts };
}

/** Calendar day of an instant in an IANA timezone, as YYYY-MM-DD. */
export function dayInTimeZone(isoInstant, timeZone) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date(isoInstant));
}

/**
 * (c) Records written by the old code used new Date().toISOString().slice(0, 10), i.e. the
 * UTC day. The bug signature is: stored date == UTC day of createTime, but != local day.
 * Records whose date matches neither (marked for another day) are left alone.
 */
export function planUtcDateFixes(attendance, { timeZone = 'Asia/Kolkata' } = {}) {
  const operations = [];
  for (const rec of attendance) {
    const date = rec.data?.date;
    if (!rec.createTime || !DATE_KEY_RE.test(date ?? '')) continue;
    const utcDay = new Date(rec.createTime).toISOString().slice(0, 10);
    const localDay = dayInTimeZone(rec.createTime, timeZone);
    if (date === utcDay && localDay !== utcDay) {
      operations.push({
        op: 'update', collection: 'attendance', id: rec.id, set: { date: localDay },
        reason: `date ${date} is the UTC day of createTime ${rec.createTime}; local day in ${timeZone} is ${localDay}`,
      });
    }
  }
  return { operations, conflicts: [] };
}

/**
 * (d) Duplicate (studentId, classId, date) records: keep the most recently updated one,
 * delete the rest. Runs on the *effective* records, i.e. after (b)/(c) changes.
 */
export function planDuplicateMerge(attendance) {
  const groups = new Map();
  for (const rec of attendance) {
    const { studentId, classId, date } = rec.data ?? {};
    if (!nonEmpty(studentId) || !nonEmpty(classId) || !nonEmpty(date)) continue;
    const key = `${studentId}|${classId}|${date}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(rec);
  }
  const operations = [];
  for (const [key, recs] of groups) {
    if (recs.length < 2) continue;
    const sorted = [...recs].sort((a, b) =>
      String(b.updateTime ?? '').localeCompare(String(a.updateTime ?? '')) || a.id.localeCompare(b.id));
    const [keep, ...drop] = sorted;
    for (const rec of drop) {
      operations.push({
        op: 'delete', collection: 'attendance', id: rec.id,
        reason: `duplicate of attendance/${keep.id} for ${key}; kept the most recently updated record`,
      });
    }
  }
  return { operations, conflicts: [] };
}

/** (e) Plaintext password fields must not exist in Firestore. */
export function planPasswordScrub(docsByCollection) {
  const operations = [];
  for (const [collection, docs] of Object.entries(docsByCollection)) {
    for (const d of docs) {
      if (d.data && Object.prototype.hasOwnProperty.call(d.data, 'password')) {
        operations.push({
          op: 'update', collection, id: d.id, deleteFields: ['password'],
          reason: 'plaintext password field must not be stored in Firestore',
        });
      }
    }
  }
  return { operations, conflicts: [] };
}

/** Applies planned update ops to in-memory docs so later steps see the effective values. */
function applyUpdates(docs, operations) {
  const sets = new Map();
  for (const op of operations) {
    if (op.op === 'update' && op.set) sets.set(op.id, { ...(sets.get(op.id) ?? {}), ...op.set });
  }
  return docs.map((d) => (sets.has(d.id) ? { ...d, data: { ...d.data, ...sets.get(d.id) } } : d));
}

/** Merges update ops that target the same doc so each doc is written once. */
function mergeOperations(operations) {
  const deleted = new Set(operations.filter((o) => o.op === 'delete').map((o) => `${o.collection}/${o.id}`));
  const merged = new Map();
  for (const op of operations) {
    const key = `${op.collection}/${op.id}`;
    if (op.op === 'update' && deleted.has(key)) continue; // pointless to update a doc being deleted
    const prev = merged.get(key);
    if (!prev || op.op === 'delete') {
      merged.set(key, { ...op, reasons: [op.reason] });
      continue;
    }
    merged.set(key, {
      ...prev,
      set: prev.set || op.set ? { ...(prev.set ?? {}), ...(op.set ?? {}) } : undefined,
      deleteFields: [...new Set([...(prev.deleteFields ?? []), ...(op.deleteFields ?? [])])],
      reasons: [...prev.reasons, op.reason],
    });
  }
  return [...merged.values()].map(({ reason: _r, ...rest }) => {
    if (!rest.set) delete rest.set;
    if (!rest.deleteFields?.length) delete rest.deleteFields;
    return rest;
  });
}

/**
 * Full plan. `fixUtcDates` controls whether (c) produces writes; when false its findings
 * are still reported under `utcDateCandidates`.
 */
export function buildMigrationPlan(snapshot, { timeZone = 'Asia/Kolkata', fixUtcDates = false } = {}) {
  const { classes = [], teachers = [], students = [], attendance = [], admins = [] } = snapshot;

  const teacherIds = planTeacherIdBackfill(classes, teachers);
  const classIds = planAttendanceClassIdBackfill(attendance, students);
  let effective = applyUpdates(attendance, classIds.operations);

  const utc = planUtcDateFixes(effective, { timeZone });
  if (fixUtcDates) effective = applyUpdates(effective, utc.operations);

  const dupes = planDuplicateMerge(effective);
  const passwords = planPasswordScrub({ teachers, students, admins });

  const operations = mergeOperations([
    ...teacherIds.operations,
    ...classIds.operations,
    ...(fixUtcDates ? utc.operations : []),
    ...dupes.operations,
    ...passwords.operations,
  ]);

  return {
    operations,
    conflicts: [...teacherIds.conflicts, ...classIds.conflicts],
    utcDateCandidates: fixUtcDates ? [] : utc.operations,
    summary: {
      classesTeacherIdBackfilled: teacherIds.operations.length,
      attendanceClassIdBackfilled: classIds.operations.length,
      utcDatesFixed: fixUtcDates ? utc.operations.length : 0,
      utcDateCandidatesReportedOnly: fixUtcDates ? 0 : utc.operations.length,
      duplicateAttendanceDeleted: dupes.operations.length,
      passwordFieldsRemoved: passwords.operations.length,
      conflicts: teacherIds.conflicts.length + classIds.conflicts.length,
      totalWrites: operations.length,
    },
  };
}
