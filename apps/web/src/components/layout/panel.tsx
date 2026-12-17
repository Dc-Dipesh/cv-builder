import { cn } from 'cn';

interface PanelProps extends React.ComponentProps<'section'> {
  heading?: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  /** Set for tables, which run to the edges of the sheet. */
  flush?: boolean;
}

/** A white sheet on the desk. Every block of content sits on one. */
export function Panel({
  heading,
  description,
  actions,
  flush,
  className,
  children,
  ...props
}: PanelProps) {
  return (
    <section
      aria-label={heading}
      className={cn('overflow-hidden rounded-lg border bg-card', className)}
      {...props}
    >
      {(heading || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4 pb-3">
          <div>
            {heading && <h2 className="text-base">{heading}</h2>}
            {description && <p className="text-sm text-muted-foreground">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      <div className={flush ? undefined : cn('px-5 pb-5', !heading && !actions && 'pt-5')}>
        {children}
      </div>
    </section>
  );
}
