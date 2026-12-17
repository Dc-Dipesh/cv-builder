import type { CvTemplate, UpdateCvTemplateInput } from '@europass/shared';
import { http } from '@/lib/api';

export const templatesService = {
  async list(): Promise<CvTemplate[]> {
    return (await http.get('/cv-templates')).data;
  },
  async update(id: string, input: UpdateCvTemplateInput): Promise<CvTemplate> {
    return (await http.patch(`/admin/cv-templates/${id}`, input)).data;
  },
};
