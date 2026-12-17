import { useMutation } from '@tanstack/react-query';
import { Link, type LinkProps } from '@tanstack/react-router';
import {
  ChartNoAxesColumn,
  FileStack,
  FileText,
  HandCoins,
  History,
  House,
  type LucideIcon,
  LogOut,
  Menu,
  ReceiptText,
  Settings,
  Tag,
  UserRound,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { endSession, useSessionUser } from '@/features/auth/session';
import { authService } from '@/services/auth.service';

interface NavItem {
  to: LinkProps['to'];
  label: string;
  icon: LucideIcon;
  /** The section's start page would otherwise stay highlighted on every page below it. */
  exact?: boolean;
}

const ADMIN_NAV: NavItem[] = [
  { to: '/admin', label: 'Overview', icon: House, exact: true },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/cvs', label: 'All CVs', icon: FileStack },
  { to: '/admin/billing', label: 'Billing', icon: ReceiptText },
  { to: '/admin/payments', label: 'Payments', icon: HandCoins },
  { to: '/admin/pricing', label: 'Pricing', icon: Tag },
  { to: '/admin/reports', label: 'Reports', icon: ChartNoAxesColumn },
  { to: '/admin/activity', label: 'Activity log', icon: History },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

const USER_NAV: NavItem[] = [
  { to: '/dashboard', label: 'Home', icon: House },
  { to: '/cvs', label: 'My CVs', icon: FileText },
  { to: '/billing', label: 'Billing', icon: ReceiptText },
  { to: '/account', label: 'Account', icon: UserRound },
];

export function Brand() {
  return (
    <span className="flex items-center gap-2.5 font-semibold tracking-tight">
      <img src="/favicon.svg" alt="" className="size-7" />
      CV Platform
    </span>
  );
}

function Navigation({ onNavigate }: { onNavigate?: () => void }) {
  const user = useSessionUser();
  const items = user.role === 'ADMIN' ? ADMIN_NAV : USER_NAV;
  const logout = useMutation({ mutationFn: authService.logout, onSuccess: endSession });

  return (
    <div className="flex h-full flex-col gap-6 p-4">
      <div className="px-2 pt-1">
        <Brand />
      </div>
      <nav aria-label="Main" className="flex-1">
        <ul className="space-y-0.5">
          {items.map(({ to, label, icon: Icon, exact }) => (
            <li key={label}>
              <Link
                to={to}
                activeOptions={{ exact, includeSearch: false }}
                onClick={onNavigate}
                className="flex min-h-10 items-center gap-3 rounded-md px-3 text-muted-foreground outline-none hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-[status=active]:bg-card data-[status=active]:font-medium data-[status=active]:text-primary data-[status=active]:shadow-xs"
              >
                <Icon className="size-4.5 shrink-0" aria-hidden />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="border-t pt-4">
        <p className="truncate px-3 font-medium">{user.fullName}</p>
        <p className="truncate px-3 text-sm text-muted-foreground">{user.email}</p>
        <Button
          variant="ghost"
          className="mt-2 w-full justify-start gap-3 px-3 text-muted-foreground"
          disabled={logout.isPending}
          onClick={() => logout.mutate()}
        >
          <LogOut aria-hidden />
          Sign out
        </Button>
        {logout.isError && (
          <p role="alert" className="px-3 pt-1 text-sm text-destructive">
            {logout.error.message}
          </p>
        )}
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[15rem_1fr]">
      <a
        href="#content"
        className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <aside className="sticky top-0 hidden h-dvh overflow-y-auto border-r lg:block">
        <Navigation />
      </aside>
      <div className="sticky top-0 z-30 flex items-center justify-between border-b bg-background px-4 py-2 lg:hidden">
        <Brand />
        <Sheet open={isMenuOpen} onOpenChange={setIsMenuOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon-lg" aria-label="Open menu">
              <Menu className="size-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 bg-background p-0" aria-describedby={undefined}>
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <Navigation onNavigate={() => setIsMenuOpen(false)} />
          </SheetContent>
        </Sheet>
      </div>
      <main id="content" className="mx-auto w-full max-w-6xl min-w-0 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {children}
      </main>
    </div>
  );
}
