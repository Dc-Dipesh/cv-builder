import type { CvTemplate } from '@europass/shared';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { toast } from 'sonner';
import { Tag } from '@/components/billing/money';
import { LoadError } from '@/components/layout/data-table';
import { PageHeader } from '@/components/layout/page-header';
import { Panel } from '@/components/layout/panel';
import { TextLink } from '@/components/layout/text-link';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ChangePasswordForm } from '@/features/auth/change-password-form';
import { templatesQuery } from '@/features/cvs/queries';
import { TemplateDialog } from '@/features/templates/template-dialog';

export const Route = createFileRoute('/_auth/_shell/admin/settings')({ component: SettingsPage });

function SettingsPage() {
  const templates = useQuery(templatesQuery());
  const [editing, setEditing] = useState<CvTemplate | null>(null);
  return (
    <>
      <PageHeader
        title="Settings"
        description={
          <>
            The price per CV has its own page under{' '}
            <TextLink to="/admin/pricing">Pricing</TextLink>.
          </>
        }
      />
      <div className="space-y-6">
        <Panel heading="CV templates" flush>
          {templates.error && !templates.data ? (
            <LoadError
              message={templates.error.message}
              onRetry={() => void templates.refetch()}
            />
          ) : (
            <ul className="divide-y border-t">
              {!templates.data && (
                <li className="px-5 py-5">
                  <Skeleton className="h-5 w-64" />
                </li>
              )}
              {templates.data?.map((template) => (
                <li key={template.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                  <span
                    aria-hidden
                    className="size-9 shrink-0 rounded-md"
                    style={{ background: template.accentColor }}
                  />
                  <div className="min-w-0 flex-1 basis-60">
                    <p className="flex flex-wrap items-center gap-2 font-medium">
                      {template.name}
                      {template.isDefault && (
                        <Tag className="bg-accent text-accent-foreground">Default</Tag>
                      )}
                      {!template.isActive && <Tag>Not available</Tag>}
                    </p>
                    <p className="text-muted-foreground">{template.description}</p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={`Edit ${template.name}`}
                    onClick={() => setEditing(template)}
                  >
                    Edit
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel heading="Your password" description="Changing it signs you out everywhere else.">
          <ChangePasswordForm onChanged={() => toast.success('Password changed')} />
        </Panel>
      </div>
      <TemplateDialog template={editing} onClose={() => setEditing(null)} />
    </>
  );
}
