/**
 * The sidebar entry to highlight for a path: the longest menu path that equals the
 * pathname or is a parent of it, so "/admin/classes/abc" highlights "Classes" and
 * not "Overview" ("/admin").
 */
export function activeNavPath(pathname: string, menuPaths: string[]): string | null {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  let best: string | null = null;
  for (const candidate of menuPaths) {
    const matches = path === candidate || path.startsWith(candidate.endsWith('/') ? candidate : `${candidate}/`);
    if (matches && (best === null || candidate.length > best.length)) best = candidate;
  }
  return best;
}

export type Crumb = { label: string; to: string | null };

const SEGMENT_LABELS: Record<string, string> = {
  admin: 'Admin',
  teacher: 'Teacher',
  student: 'Student',
  teachers: 'Teachers',
  classes: 'Classes',
  students: 'Students',
  tickets: 'Tickets',
  profile: 'Profile',
  attendance: 'Attendance',
  timetable: 'Timetable',
  'attendance-history': 'History',
  class: 'Class',
};

// Segments that are followed by a record id (shown as "Details" instead of the raw id).
const ID_PARENTS = new Set(['teachers', 'classes', 'students', 'tickets', 'class']);
// Segments that have no page of their own (e.g. there is no /teacher/class).
const NOT_LINKABLE = new Set(['class']);

/** Breadcrumbs after "Home" for a path; the last crumb is the current page (to = null). */
export function buildBreadcrumbs(pathname: string): Crumb[] {
  const segments = pathname.split('/').filter((s) => s !== '' && s !== 'dashboard');
  return segments.map((segment, idx) => {
    const isId = idx > 0 && ID_PARENTS.has(segments[idx - 1]) && !SEGMENT_LABELS[segment];
    const label = isId
      ? 'Details'
      : SEGMENT_LABELS[segment] ?? decodeURIComponent(segment).replace(/[-_]+/g, ' ').replace(/^./, (c) => c.toUpperCase());
    const isLast = idx === segments.length - 1;
    const to = isLast || NOT_LINKABLE.has(segment) ? null : '/' + segments.slice(0, idx + 1).join('/');
    return { label, to };
  });
}
