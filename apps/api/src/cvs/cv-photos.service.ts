import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { CvSummary } from '@europass/shared';
import sharp from 'sharp';
import type { AuthUser } from '../auth/auth-user.js';
import { ApiException } from '../common/api.exception.js';
import { PrismaService } from '../database/prisma.service.js';
import { ObjectStorage } from '../storage/object-storage.js';
import { CvsService } from './cvs.service.js';

const PHOTO_SIZE = 600;
const ACCEPTED_FORMATS = new Set(['jpeg', 'png', 'webp']);

@Injectable()
export class CvPhotosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: ObjectStorage,
    private readonly cvs: CvsService,
  ) {}

  async replace(user: AuthUser, cvId: string, file: Buffer | undefined): Promise<CvSummary> {
    if (!file?.length) {
      throw ApiException.invalid([{ path: 'file', message: 'Choose a photo to upload' }]);
    }
    const current = await this.ownCv(user, cvId);
    const key = `photos/${user.id}/${cvId}/${randomUUID()}.jpg`;
    await this.storage.put(key, await this.normalise(file), 'image/jpeg');
    try {
      await this.cvs.saveRevision(user.id, cvId, current.revision, { photoKey: key });
    } catch (error) {
      await this.cvs.discardPhoto(key);
      throw error;
    }
    if (current.photoKey) await this.cvs.discardPhoto(current.photoKey);
    return this.cvs.summary(cvId);
  }

  async remove(user: AuthUser, cvId: string): Promise<CvSummary> {
    const current = await this.ownCv(user, cvId);
    if (current.photoKey) {
      await this.cvs.saveRevision(user.id, cvId, current.revision, { photoKey: null });
      await this.cvs.discardPhoto(current.photoKey);
    }
    return this.cvs.summary(cvId);
  }

  async read(viewer: AuthUser, cvId: string): Promise<Buffer> {
    const cv = await this.prisma.cv.findFirst({
      where: { id: cvId, ...this.cvs.visibleTo(viewer) },
      select: { photoKey: true },
    });
    const photo = cv?.photoKey ? await this.storage.get(cv.photoKey) : null;
    if (!photo) throw ApiException.notFound('Photo');
    return photo;
  }

  private async ownCv(user: AuthUser, id: string) {
    const cv = await this.prisma.cv.findFirst({
      where: { id, userId: user.id },
      select: { revision: true, photoKey: true },
    });
    if (!cv) throw ApiException.notFound('CV');
    return cv;
  }

  /**
   * Decodes and re-encodes the upload. That proves it is an image whatever its name claims, drops
   * GPS and other metadata, and gives every template the same square JPEG.
   */
  private async normalise(file: Buffer): Promise<Buffer> {
    try {
      const image = sharp(file, { limitInputPixels: 60_000_000 });
      const { format } = await image.metadata();
      if (!ACCEPTED_FORMATS.has(format ?? '')) throw new Error(`Unsupported format ${format}`);
      return await image
        .rotate()
        .resize(PHOTO_SIZE, PHOTO_SIZE, { fit: 'cover', position: sharp.strategy.attention })
        .flatten({ background: '#ffffff' })
        .jpeg({ quality: 88 })
        .toBuffer();
    } catch {
      throw ApiException.invalid([
        { path: 'file', message: 'That file is not a JPEG, PNG or WebP photo' },
      ]);
    }
  }
}
