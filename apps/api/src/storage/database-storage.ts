import type { PrismaService } from '../database/prisma.service.js';
import { ObjectStorage } from './object-storage.js';

/** Keeps files in PostgreSQL. Photos are small, and this way they are part of every backup. */
export class DatabaseStorage extends ObjectStorage {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async put(key: string, body: Buffer, contentType: string): Promise<void> {
    const file = { contentType, body: new Uint8Array(body) };
    await this.prisma.storedFile.upsert({ where: { key }, create: { key, ...file }, update: file });
  }

  async get(key: string): Promise<Buffer | null> {
    const file = await this.prisma.storedFile.findUnique({ where: { key }, select: { body: true } });
    return file ? Buffer.from(file.body) : null;
  }

  async delete(key: string): Promise<void> {
    await this.prisma.storedFile.deleteMany({ where: { key } });
  }
}
