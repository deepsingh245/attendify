// Pure builder for the public demo dataset (no Firebase calls, so it is unit-testable).
// scripts/demo/setup.mjs writes what this returns.

export const DEMO_UIDS = { admin: 'demo-admin', teacher: 'demo-teacher', student: 'demo-student' };

export const DEFAULT_DEMO_EMAILS = {
  admin: 'demo-admin@example.com',
  teacher: 'demo-teacher@example.com',
  student: 'demo-student@example.com',
};

// Fictional people only. The first student of class A is the demo student login.
const CLASSES = [
  {
    id: 'demo-class-10a',
    className: 'Demo 10-A',
    subject: 'Mathematics',
    students: ['Aarav Mehta', 'Diya Kapoor', 'Kabir Singh', 'Meera Iyer', 'Rohan Das', 'Sara Khan'],
  },
  {
    id: 'demo-class-10b',
    className: 'Demo 10-B',
    subject: 'Mathematics',
    students: ['Ananya Rao', 'Ishaan Verma', 'Neha Joshi', 'Vikram Nair', 'Zoya Ali'],
  },
];

/** YYYY-MM-DD of `date` as seen in `timeZone`. */
export function localDateKey(date, timeZone) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

/** The `count` school days (Mon-Fri) before `todayKey`, oldest first. */
export function previousSchoolDays(todayKey, count) {
  const [y, m, d] = todayKey.split('-').map(Number);
  const days = [];
  for (let offset = 1; days.length < count && offset < count * 3; offset++) {
    const day = new Date(Date.UTC(y, m - 1, d - offset));
    const weekday = day.getUTCDay();
    if (weekday !== 0 && weekday !== 6) days.push(day.toISOString().slice(0, 10));
  }
  return days.reverse();
}

// Deterministic pseudo-random status, mostly Present, so every reset looks the same.
function statusFor(studentId, date) {
  let h = 2166136261;
  for (const ch of `${studentId}|${date}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const r = h % 100;
  if (r < 78) return 'Present';
  if (r < 88) return 'Late';
  if (r < 96) return 'Absent';
  return 'Leave';
}

const studentId = (classIndex, i) =>
  classIndex === 0 && i === 0 ? DEMO_UIDS.student : `demo-student-${classIndex + 1}${String(i + 1).padStart(2, '0')}`;
const slugEmail = (name) => `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@example.com`;

/**
 * Everything the demo needs: Auth users, Firestore docs (path -> data) and the demo
 * markers. `now` and `timeZone` decide which past school days get sample attendance.
 */
export function buildDemoData({ emails = DEFAULT_DEMO_EMAILS, now = new Date(), timeZone = 'Asia/Kolkata', days = 15 } = {}) {
  const today = localDateKey(now, timeZone);
  const stamp = now.toISOString();
  const docs = {};

  docs[`admins/${DEMO_UIDS.admin}`] = {
    id: DEMO_UIDS.admin, role: 'admin', userName: 'Demo Admin', email: emails.admin,
    isActive: true, createdAt: stamp, updatedAt: stamp,
  };
  docs[`teachers/${DEMO_UIDS.teacher}`] = {
    id: DEMO_UIDS.teacher, role: 'teacher', userName: 'Demo Teacher', email: emails.teacher, subject: 'Mathematics',
    classes: CLASSES.map((c) => ({ id: c.id, isAttendanceMarkedForToday: false, completed: false })),
    isActive: true, createdAt: stamp, updatedAt: stamp,
  };

  const schoolDays = previousSchoolDays(today, days);
  const attendance = {};
  CLASSES.forEach((cls, ci) => {
    const ids = cls.students.map((_, i) => studentId(ci, i));
    docs[`classes/${cls.id}`] = { id: cls.id, className: cls.className, subject: cls.subject, teacherId: DEMO_UIDS.teacher, students: ids };
    cls.students.forEach((name, i) => {
      const id = ids[i];
      const isLogin = id === DEMO_UIDS.student;
      docs[`students/${id}`] = {
        id, role: 'student', userName: isLogin ? `${name} (Demo Student)` : name,
        email: isLogin ? emails.student : slugEmail(name),
        classId: cls.id, classes: [cls.id], rollNo: i + 1,
        isActive: true, createdAt: stamp, updatedAt: stamp,
      };
      for (const date of schoolDays) {
        attendance[`attendance/${cls.id}_${id}_${date}`] = {
          studentId: id, classId: cls.id, date, status: statusFor(id, date), markedBy: DEMO_UIDS.teacher,
        };
      }
    });
  });

  const accounts = Object.entries(DEMO_UIDS).map(([role, uid]) => ({
    role, uid, email: emails[role], displayName: `Demo ${role[0].toUpperCase()}${role.slice(1)}`,
  }));
  for (const { role, uid } of accounts) docs[`demoAccounts/${uid}`] = { role, managedBy: 'scripts/demo/setup.mjs' };

  return {
    today,
    accounts,
    docs,
    attendance,
    classIds: CLASSES.map((c) => c.id),
    summary: {
      accounts: accounts.length,
      classes: CLASSES.length,
      students: CLASSES.reduce((n, c) => n + c.students.length, 0),
      schoolDays: schoolDays.length,
      attendanceRecords: Object.keys(attendance).length,
    },
  };
}
