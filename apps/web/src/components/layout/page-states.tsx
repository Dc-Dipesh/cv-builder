import { type ErrorComponentProps, Link, useRouter } from '@tanstack/react-router';
import { LoaderCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { errorMessage } from '@/lib/api-error';

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-6 text-center">
      {children}
    </div>
  );
}

export function PageLoading() {
  const [isSlow, setIsSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), 5_000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <Centered>
      <LoaderCircle className="size-6 animate-spin text-primary" aria-hidden />
      <p role="status" className="max-w-sm text-muted-foreground">
        {isSlow ? 'The server is waking up. This can take up to a minute.' : 'Loading'}
      </p>
    </Centered>
  );
}

export function PageError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <Centered>
      <h1 className="text-xl">This page did not load</h1>
      <p className="max-w-md text-muted-foreground">{errorMessage(error)}</p>
      <Button
        onClick={() => {
          reset();
          void router.invalidate();
        }}
      >
        Try again
      </Button>
    </Centered>
  );
}

export function PageNotFound() {
  return (
    <Centered>
      <h1 className="text-xl">Page not found</h1>
      <p className="max-w-md text-muted-foreground">
        The link may be old, or the page may belong to another account.
      </p>
      <Button asChild>
        <Link to="/">Go to the start page</Link>
      </Button>
    </Centered>
  );
}
