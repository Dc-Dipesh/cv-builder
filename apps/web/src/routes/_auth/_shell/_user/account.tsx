import { createFileRoute } from '@tanstack/react-router';
import { toast } from 'sonner';
import { DetailList } from '@/components/layout/detail-list';
import { PageHeader } from '@/components/layout/page-header';
import { Panel } from '@/components/layout/panel';
import { ChangePasswordForm } from '@/features/auth/change-password-form';
import { useSessionUser } from '@/features/auth/session';

export const Route = createFileRoute('/_auth/_shell/_user/account')({ component: AccountPage });

function AccountPage() {
  const user = useSessionUser();
  return (
    <>
      <PageHeader title="Account" />
      <div className="space-y-6">
        <Panel
          heading="Your details"
          description="Ask your administrator if something here needs to change."
        >
          <DetailList
            items={[
              { label: 'Name', value: user.fullName },
              { label: 'Email', value: user.email },
            ]}
          />
        </Panel>
        <Panel heading="Password" description="Changing it signs you out everywhere else.">
          <ChangePasswordForm onChanged={() => toast.success('Password changed')} />
        </Panel>
      </div>
    </>
  );
}
