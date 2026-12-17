import { createLink } from '@tanstack/react-router';
import { cn } from 'cn';

/** A typed router link that looks like one. */
export const TextLink = createLink(function TextLink({
  className,
  ...props
}: React.ComponentProps<'a'>) {
  return (
    <a
      className={cn(
        'rounded-sm font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
      {...props}
    />
  );
});
