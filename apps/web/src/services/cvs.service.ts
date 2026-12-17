import type {
  AdminCvGroup,
  AdminListCvsQuery,
  CreateCvInput,
  CvDetail,
  CvDownload,
  CvSummary,
  DeleteCvResult,
  DownloadCvInput,
  DownloadResult,
  ListCvsQuery,
  Paginated,
  PaginationQuery,
  UpdateCvInput,
} from '@europass/shared';
import { http } from '@/lib/api';

export const cvsService = {
  async list(params: Partial<ListCvsQuery>): Promise<Paginated<CvSummary>> {
    return (await http.get('/cvs', { params })).data;
  },
  async get(id: string): Promise<CvDetail> {
    return (await http.get(`/cvs/${id}`)).data;
  },
  async create(input: CreateCvInput): Promise<CvDetail> {
    return (await http.post('/cvs', input)).data;
  },
  async update(id: string, input: UpdateCvInput): Promise<CvSummary> {
    return (await http.patch(`/cvs/${id}`, input)).data;
  },
  async remove(id: string): Promise<DeleteCvResult> {
    return (await http.delete(`/cvs/${id}`)).data;
  },
  async restore(id: string): Promise<CvSummary> {
    return (await http.post(`/cvs/${id}/restore`)).data;
  },
  async recordDownload(id: string, input: DownloadCvInput): Promise<DownloadResult> {
    return (await http.post(`/cvs/${id}/download`, input)).data;
  },
  async downloads(id: string, params: Partial<PaginationQuery>): Promise<Paginated<CvDownload>> {
    return (await http.get(`/cvs/${id}/downloads`, { params })).data;
  },
  async uploadPhoto(id: string, file: File): Promise<CvSummary> {
    const form = new FormData();
    form.append('file', file);
    return (await http.post(`/cvs/${id}/photo`, form)).data;
  },
  async removePhoto(id: string): Promise<CvSummary> {
    return (await http.delete(`/cvs/${id}/photo`)).data;
  },
  async photo(id: string): Promise<Blob> {
    return (await http.get(`/cvs/${id}/photo`, { responseType: 'blob' })).data;
  },
  async groupedByUser(params: Partial<AdminListCvsQuery>): Promise<Paginated<AdminCvGroup>> {
    return (await http.get('/admin/cvs', { params })).data;
  },
  async byUser(userId: string, params: Partial<ListCvsQuery>): Promise<Paginated<CvSummary>> {
    return (await http.get(`/admin/users/${userId}/cvs`, { params })).data;
  },
};
