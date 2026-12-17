import { createFileRoute, redirect, useRouter } from '@tanstack/react-router';
import { FrontPage } from '@/components/layout/front-page';
import { ChangePasswordForm } from '@/features/auth/change-password-form';
import { homeFor } from '@/features/auth/guards';
import { getSessionUser } from '@/features/auth/session';

export const Route = createFileRoute('/new-password')({
  beforeLoad: async () => {
    const user = await getSessionUser();
    if (!user) throw redirect({ to: '/login' });
    if (!user.mustChangePassword) throw redirect({ to: homeFor(user.role) });
  },
  component: NewPasswordPage,
});

function NewPasswordPage() {
  const router = useRouter();
  return (
    <FrontPage
      title="Choose your own password"
      description="You signed in with a temporary password. Replace it to continue."
    >
      <ChangePasswordForm
        currentLabel="Temporary password"
        onChanged={() => void router.invalidate()}
      />
    </FrontPage>
  );
}
