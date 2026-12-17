import type { AdminListCvsQuery, ListCvsQuery, PaginationQuery } from '@europass/shared';
import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { cvsService } from '@/services/cvs.service';
import { templatesService } from '@/services/templates.service';

export const myCvsQuery = (params: Partial<ListCvsQuery>) =>
  queryOptions({
    queryKey: ['cvs', 'mine', params],
    queryFn: () => cvsService.list(params),
    placeholderData: keepPreviousData,
  });

export const cvQuery = (id: string) =>
  queryOptions({ queryKey: ['cvs', 'detail', id], queryFn: () => cvsService.get(id) });

export const cvDownloadsQuery = (id: string, params: Partial<PaginationQuery>) =>
  queryOptions({
    queryKey: ['cvs', 'downloads', id, params],
    queryFn: () => cvsService.downloads(id, params),
    placeholderData: keepPreviousData,
  });

export const groupedCvsQuery = (params: Partial<AdminListCvsQuery>) =>
  queryOptions({
    queryKey: ['cvs', 'grouped', params],
    queryFn: () => cvsService.groupedByUser(params),
    placeholderData: keepPreviousData,
  });

export const userCvsQuery = (userId: string, params: Partial<ListCvsQuery>) =>
  queryOptions({
    queryKey: ['cvs', 'user', userId, params],
    queryFn: () => cvsService.byUser(userId, params),
    placeholderData: keepPreviousData,
  });

export const templatesQuery = () =>
  queryOptions({ queryKey: ['templates'], queryFn: templatesService.list });

/** The photo as a data URL, which both the page and the PDF engine can use directly. */
export const photoQuery = (cvId: string, photoVersion: string | null) =>
  queryOptions({
    queryKey: ['cvs', 'photo', cvId, photoVersion],
    queryFn: async () => toDataUrl(await cvsService.photo(cvId)),
    enabled: photoVersion !== null,
    // A new photo gets a new version, so this one never goes out of date.
    staleTime: Infinity,
  });

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('load', () => resolve(String(reader.result)));
    reader.addEventListener('error', () => reject(new Error('The photo could not be read')));
    reader.readAsDataURL(blob);
  });
}
