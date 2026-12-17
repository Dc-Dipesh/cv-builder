import { Brand } from './app-shell';
import { useDocumentTitle } from './page-header';

interface FrontPageProps {
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

/** One sheet on the desk, for the screens outside the main layout. */
export function FrontPage({ title, description, children, footer }: FrontPageProps) {
  useDocumentTitle(title);
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-4 py-10">
      <Brand />
      <div className="rounded-lg border bg-card p-6 shadow-page sm:p-8">
        <h1 className="text-xl">{title}</h1>
        {description && <p className="mt-1 text-muted-foreground">{description}</p>}
        <div className="mt-6">{children}</div>
      </div>
      {footer && <p className="text-sm text-muted-foreground">{footer}</p>}
    </main>
  );
}
