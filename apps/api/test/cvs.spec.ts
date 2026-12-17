import { type CvDetail, type CvSummary, emptyCvData } from '@europass/shared';
import sharp from 'sharp';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MAX_PHOTO_BYTES } from '../src/cvs/cvs.controller.js';
import { ObjectStorage } from '../src/storage/object-storage.js';
import { type Account, Harness } from './support/harness.js';

let t: Harness;
let admin: Account;
let user: Account;
beforeAll(async () => {
  t = await Harness.start();
});
afterAll(() => t.stop());
beforeEach(async () => {
  await t.reset();
  admin = await t.createAccount('ADMIN');
  user = await t.createAccount('USER', 'Asha Gurung');
});

const templates = async () => (await t.as(admin).get('/cv-templates').expect(200)).body;

describe('creating and saving', () => {
  it('starts as a free draft on the default template', async () => {
    const { body } = await t.as(user).post('/cvs').send({ title: ' Nurse CV ' }).expect(201);
    expect(body).toMatchObject({
      title: 'Nurse CV',
      status: 'DRAFT',
      revision: 1,
      firstDownloadedAt: null,
      archivedAt: null,
      template: { key: 'europass-classic' },
      data: emptyCvData(),
    });
    expect(await t.prisma.cvCharge.count()).toBe(0);
  });

  it('keeps every section exactly as entered, including Unicode', async () => {
    const { body: cv } = await t.as(user).post('/cvs').send({ title: 'CV' }).expect(201);
    const data = emptyCvData();
    data.personal.firstName = 'आशा';
    data.personal.lastName = 'गुरुङ';
    data.summary = 'Zażółć gęślą jaźń — Ελληνικά — Привет';
    data.hobbies = [{ id: 'h1', name: 'Trekking', description: '  spaces kept  ' }];
    data.layout = { order: ['hobbies', 'summary'], hidden: ['awards'] };
    const saved = await t.as(user).patch(`/cvs/${cv.id}`).send({ revision: 1, data }).expect(200);
    expect(saved.body).toMatchObject({ revision: 2, candidateName: 'आशा गुरुङ' });
    const { body } = await t.as(user).get(`/cvs/${cv.id}`).expect(200);
    expect(body.data).toEqual(data);
  });

  it('rejects content that does not have the shape of a CV', async () => {
    const { body: cv } = await t.as(user).post('/cvs').send({ title: 'CV' }).expect(201);
    const patch = (data: unknown) =>
      t.as(user).patch(`/cvs/${cv.id}`).send({ revision: 1, data }).expect(400);
    await patch({ summary: 'only this' });
    await patch({ ...emptyCvData(), summary: 'x'.repeat(3001) });
    await patch({ ...emptyCvData(), hobbies: 'none' });
    await t.as(user).patch(`/cvs/${cv.id}`).send({ revision: 1 }).expect(400);
  });

  it('refuses to overwrite changes made in another tab', async () => {
    const { body: cv } = await t.as(user).post('/cvs').send({ title: 'CV' }).expect(201);
    const save = (title: string) =>
      t.as(user).patch(`/cvs/${cv.id}`).send({ revision: 1, title });
    const results = await Promise.all([save('First'), save('Second')]);
    expect(results.map(({ status }) => status).toSorted()).toEqual([200, 409]);
    expect(results.find(({ status }) => status === 409)?.body.code).toBe('CV_REVISION_CONFLICT');
  });
});

describe('listing', () => {
  it('searches by title and by the name on the CV, newest edit first', async () => {
    await t.createCv(user, 'Hospital application', 'Maya');
    await t.createCv(user, 'Bank application', 'Ramesh');
    const titles = async (query: string) => {
      const { body } = await t.as(user).get(`/cvs?${query}`).expect(200);
      return body.items.map((cv: CvSummary) => cv.title);
    };
    expect(await titles('')).toEqual(['Bank application', 'Hospital application']);
    expect(await titles('search=maya')).toEqual(['Hospital application']);
    expect(await titles('status=DOWNLOADED')).toEqual([]);
  });

  it('groups all CVs by user for administrators', async () => {
    const other = await t.createAccount('USER', 'Bikash Thapa');
    await t.createCv(user, 'One');
    await t.createCv(user, 'Two');
    await t.createCv(other, 'Three');
    const { body } = await t.as(admin).get('/admin/cvs').expect(200);
    expect(body.total).toBe(2);
    expect(
      body.items.map((group: { user: { fullName: string }; cvs: CvSummary[] }) => [
        group.user.fullName,
        group.cvs.map((cv) => cv.title),
      ]),
    ).toEqual([
      ['Bikash Thapa', ['Three']],
      ['Asha Gurung', ['Two', 'One']],
    ]);
    const { body: filtered } = await t.as(admin).get('/admin/cvs?search=one').expect(200);
    expect(filtered.items).toHaveLength(1);
    expect(filtered.items[0]).toMatchObject({ totalCvs: 1 });
    const { body: byUser } = await t.as(admin).get(`/admin/users/${other.id}/cvs`).expect(200);
    expect(byUser.total).toBe(1);
  });
});

describe('deleting', () => {
  it('deletes an unbilled draft for good', async () => {
    const cv = await t.createCv(user);
    const { body } = await t.as(user).delete(`/cvs/${cv.id}`).expect(200);
    expect(body).toEqual({ outcome: 'deleted' });
    await t.as(user).get(`/cvs/${cv.id}`).expect(404);
  });

  it('archives a billed CV, keeps its charge, and can restore it', async () => {
    const cv = await t.createCv(user, 'Billed');
    await t.download(user, cv);
    const { body } = await t.as(user).delete(`/cvs/${cv.id}`).expect(200);
    expect(body).toEqual({ outcome: 'archived' });

    const list = async (archived: boolean) =>
      (await t.as(user).get(`/cvs?archived=${archived}`).expect(200)).body.total;
    expect([await list(false), await list(true)]).toEqual([0, 1]);
    expect(await t.prisma.cvCharge.count()).toBe(1);

    const edit = await t
      .as(user)
      .patch(`/cvs/${cv.id}`)
      .send({ revision: cv.revision, title: 'x' })
      .expect(409);
    expect(edit.body.code).toBe('CV_ARCHIVED');
    await t.downloadRequest(user, cv).expect(409);

    await t.as(user).post(`/cvs/${cv.id}/restore`).expect(200);
    expect((await t.download(user, cv)).charged).toBe(false);
  });
});

describe('templates', () => {
  it('hides a disabled template from users but leaves CVs that use it working', async () => {
    const all = await templates();
    const [, modern] = all;
    const { body: cv } = await t
      .as(user)
      .post('/cvs')
      .send({ title: 'CV', templateId: modern.id })
      .expect(201);
    await t
      .as(admin)
      .patch(`/admin/cv-templates/${modern.id}`)
      .send({ isActive: false })
      .expect(200);

    const { body: visible } = await t.as(user).get('/cv-templates').expect(200);
    expect(visible).toHaveLength(all.length - 1);
    expect(visible).not.toContainEqual(expect.objectContaining({ id: modern.id }));
    const { body } = await t
      .as(user)
      .post('/cvs')
      .send({ title: 'CV', templateId: modern.id })
      .expect(409);
    expect(body.code).toBe('TEMPLATE_UNAVAILABLE');
    await t
      .as(user)
      .patch(`/cvs/${cv.id}`)
      .send({ revision: 1, title: 'Still editable', templateId: modern.id })
      .expect(200);
  });

  it('always has exactly one available default', async () => {
    const [classic, modern] = await templates();
    const patch = (id: string, body: object) =>
      t.as(admin).patch(`/admin/cv-templates/${id}`).send(body);
    await patch(classic.id, { isActive: false }).expect(409);
    await patch(classic.id, { isDefault: false }).expect(400);
    await patch(modern.id, { isDefault: true, accentColor: '#123456' }).expect(200);
    const defaults = (await templates()).filter(({ isDefault }: CvDetail & { isDefault: boolean }) => isDefault);
    expect(defaults).toHaveLength(1);
    expect(defaults[0]).toMatchObject({ key: 'modern-professional', accentColor: '#123456' });
  });
});

describe('photographs', () => {
  const png = () =>
    sharp({ create: { width: 900, height: 1200, channels: 4, background: '#336699' } })
      .withExif({ IFD0: { Artist: 'secret-location' } })
      .png()
      .toBuffer();
  const upload = (cvId: string, file: Buffer, name = 'me.png') =>
    t.as(user).post(`/cvs/${cvId}/photo`).attach('file', file, name);
  const storedPhotos = async () =>
    (await t.prisma.cv.findMany({ select: { photoKey: true } })).map(({ photoKey }) => photoKey);

  it('normalises an upload to a square JPEG without metadata', async () => {
    const cv = await t.createCv(user);
    const { body } = await upload(cv.id, await png()).expect(200);
    expect(body.photoVersion).toMatch(/^[0-9a-f-]{36}$/);
    expect(body.revision).toBe(cv.revision + 1);

    const photo = await t.as(user).get(`/cvs/${cv.id}/photo`).expect(200);
    expect(photo.get('Content-Type')).toBe('image/jpeg');
    const metadata = await sharp(photo.body as Buffer).metadata();
    expect(metadata).toMatchObject({ format: 'jpeg', width: 600, height: 600 });
    expect(metadata.exif).toBeUndefined();
    await t.as(admin).get(`/cvs/${cv.id}/photo`).expect(200);
  });

  it('replaces and removes photos without leaving files behind', async () => {
    const storage = t.app.get(ObjectStorage);
    const cv = await t.createCv(user);
    await upload(cv.id, await png()).expect(200);
    const [first] = await storedPhotos();
    await upload(cv.id, await png()).expect(200);
    const [second] = await storedPhotos();
    expect(second).not.toBe(first);
    expect(await storage.get(first ?? '')).toBeNull();

    const { body } = await t.as(user).delete(`/cvs/${cv.id}/photo`).expect(200);
    expect(body.photoVersion).toBeNull();
    expect(await storage.get(second ?? '')).toBeNull();
    expect(await t.prisma.storedFile.count()).toBe(0);
    await t.as(user).get(`/cvs/${cv.id}/photo`).expect(404);
  });

  it('rejects files that are not photos, whatever they are called', async () => {
    const cv = await t.createCv(user);
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>';
    await upload(cv.id, Buffer.from(svg), 'me.png').expect(400);
    await upload(cv.id, Buffer.from('not an image'), 'me.jpg').expect(400);
    await t.as(user).post(`/cvs/${cv.id}/photo`).expect(400);
    await upload(cv.id, Buffer.alloc(MAX_PHOTO_BYTES + 1)).expect(413);
    expect(await storedPhotos()).toEqual([null]);
  });
});
