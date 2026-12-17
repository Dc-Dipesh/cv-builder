import { createFileRoute, redirect, useRouter } from '@tanstack/react-router';
import { z } from 'zod';
import { FrontPage } from '@/components/layout/front-page';
import { safeRedirect } from '@/features/auth/guards';
import { LoginForm } from '@/features/auth/login-form';
import { getSessionUser } from '@/features/auth/session';

export const Route = createFileRoute('/login')({
  validateSearch: z.object({ redirect: z.string().optional().catch(undefined) }),
  beforeLoad: async ({ search }) => {
    if (await getSessionUser()) throw redirect({ href: safeRedirect(search.redirect) ?? '/' });
  },
  component: LoginPage,
});

function LoginPage() {
  const router = useRouter();
  return (
    <FrontPage
      title="Sign in"
      footer="Accounts are created by your administrator. If you have forgotten your password, ask them to reset it."
    >
      {/* Running the guards again moves on to the page that was asked for. */}
      <LoginForm onSignedIn={() => void router.invalidate()} />
    </FrontPage>
  );
}
