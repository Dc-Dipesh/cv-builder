import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { toast } from 'sonner';
import { ERROR_TOAST } from '@/lib/toasts';
import { findIssues } from './download/download-cv';
import { useCvDownload } from './download/use-cv-download';
import { cvQuery, photoQuery } from './queries';

/** Downloads a CV from a list, where its content has not been loaded yet. */
export function useListDownload() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const load = (id: string) => queryClient.fetchQuery({ ...cvQuery(id), staleTime: 0 });
  return useCvDownload({
    check: async ({ id }) => findIssues((await load(id)).data),
    onIncomplete: ({ id, title }, issues) =>
      toast.error(
        `“${title}” is not ready: ${issues[0]?.message ?? 'something is missing'}${
          issues.length > 1 ? `, and ${issues.length - 1} more` : ''
        }.`,
        {
          ...ERROR_TOAST,
          action: {
            label: 'Open it',
            onClick: () => void navigate({ to: '/cvs/$cvId', params: { cvId: id } }),
          },
        },
      ),
    withSource: async ({ id }, run) => {
      const cv = await load(id);
      const photo = cv.photoVersion
        ? await queryClient.ensureQueryData(photoQuery(id, cv.photoVersion))
        : null;
      return run({ id, revision: cv.revision, data: cv.data, template: cv.template, photo });
    },
  });
}
