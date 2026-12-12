import { Eye } from 'lucide-react';
import { useDemoRole } from '@/lib/demo';

/** Thin notice shown above every page while signed in with a public demo account. */
const DemoBanner = () => {
  const role = useDemoRole();
  if (!role) return null;
  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 border-b border-amber-300/60 bg-amber-50 px-4 py-2 text-center text-xs text-amber-900 dark:border-amber-700/50 dark:bg-amber-950/40 dark:text-amber-200 sm:text-sm"
    >
      <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>
        You're exploring the <strong>demo {role}</strong> account. It's read-only
        {role === 'teacher' ? ', except marking attendance for your demo classes.' : '.'}
      </span>
    </div>
  );
};

export default DemoBanner;
