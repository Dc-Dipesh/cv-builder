import { CV_SECTIONS } from '@europass/shared';
import { useMutation } from '@tanstack/react-query';
import { createFileRoute, useRouter } from '@tanstack/react-router';
import { useState } from 'react';
import { z } from 'zod';
import { FormError } from '@/components/forms/form-error';
import { FrontPage } from '@/components/layout/front-page';
import { TextLink } from '@/components/layout/text-link';
import { Button } from '@/components/ui/button';
import { requireRole } from '@/features/auth/guards';
import { CvEditor } from '@/features/cvs/editor/cv-editor';
import { cvQuery, templatesQuery } from '@/features/cvs/queries';
import { cvsService } from '@/services/cvs.service';

export const Route = createFileRoute('/_auth/cvs/$cvId')({
  validateSearch: z.object({
    section: z.enum(['personal', ...CV_SECTIONS]).optional().catch(undefined),
  }),
  beforeLoad: ({ context }) => requireRole(context.user, 'USER'),
  // The editor must start from the newest saved version, or its first save would be refused. So this
  // always asks the server, and nothing is kept once the page is left.
  preload: false,
  gcTime: 0,
  staleTime: Infinity,
  loader: async ({ context: { queryClient }, params }) => {
    const [cv, templates] = await Promise.all([
      queryClient.fetchQuery({ ...cvQuery(params.cvId), staleTime: 0 }),
      queryClient.ensureQueryData(templatesQuery()),
    ]);
    return { cv, templates };
  },
  component: EditorPage,
});

function EditorPage() {
  const loaded = Route.useLoaderData();
  const { section = 'personal' } = Route.useSearch();
  const navigate = Route.useNavigate();
  // Counts reloads, so that the editor starts over with the version it was given.
  const [opened, setOpened] = useState({ cv: loaded.cv, version: 0 });

  if (opened.cv.archivedAt) return <ArchivedCv id={opened.cv.id} title={opened.cv.title} />;
  return (
    <CvEditor
      key={opened.version}
      cv={opened.cv}
      templates={loaded.templates}
      section={section}
      onSectionChange={(next) => void navigate({ search: { section: next }, replace: true })}
      onReload={async () => {
        const cv = await cvsService.get(opened.cv.id);
        setOpened(({ version }) => ({ cv, version: version + 1 }));
      }}
    />
  );
}

function ArchivedCv({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const restore = useMutation({
    mutationFn: () => cvsService.restore(id),
    onSuccess: () => window.location.reload(),
  });
  return (
    <FrontPage title={title} description="This CV is in your archive. Restore it to edit or download it.">
      <div className="space-y-4">
        <FormError error={restore.error} />
        <div className="flex items-center gap-4">
          <Button disabled={restore.isPending} onClick={() => restore.mutate()}>
            Restore
          </Button>
          <TextLink to="/cvs" onClick={() => void router.invalidate()}>
            Back to my CVs
          </TextLink>
        </div>
      </div>
    </FrontPage>
  );
}
