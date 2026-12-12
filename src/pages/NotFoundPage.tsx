import { Link, useLocation } from 'react-router-dom';
import { SearchX } from 'lucide-react';
import { Button } from '@/components/ui/button';

const NotFoundPage = () => {
  const { pathname } = useLocation();
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-6 text-center">
      <SearchX className="h-12 w-12 text-muted-foreground" aria-hidden="true" />
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-foreground">Page not found</h1>
        <p className="text-sm text-muted-foreground">
          There is no page at <code className="rounded bg-muted px-1 py-0.5 text-foreground">{pathname}</code>.
        </p>
      </div>
      <Button asChild>
        <Link to="/">Go to your dashboard</Link>
      </Button>
    </div>
  );
};

export default NotFoundPage;
