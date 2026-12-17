import { mkdtemp } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LocalStorage } from './local-storage.js';
import type { ObjectStorage } from './object-storage.js';
import { S3Storage } from './s3-storage.js';

const body = Buffer.from([0xff, 0xd8, 0x00, 0x01, 0xff]);

async function behavesLikeStorage(storage: ObjectStorage): Promise<void> {
  expect(await storage.get('photos/a/b.jpg')).toBeNull();
  await storage.put('photos/a/b.jpg', body, 'image/jpeg');
  expect(await storage.get('photos/a/b.jpg')).toEqual(body);
  await storage.delete('photos/a/b.jpg');
  expect(await storage.get('photos/a/b.jpg')).toBeNull();
  await storage.delete('photos/a/b.jpg');
}

describe('LocalStorage', () => {
  it('stores, reads and deletes files', async () => {
    await behavesLikeStorage(new LocalStorage(await mkdtemp(join(tmpdir(), 'storage-'))));
  });

  it('refuses keys outside its folder', async () => {
    const storage = new LocalStorage(await mkdtemp(join(tmpdir(), 'storage-')));
    await expect(storage.get('../../etc/passwd')).rejects.toThrow(/escapes/);
  });
});

/** A minimal stand-in for the S3 HTTP protocol: enough to check what the driver sends. */
describe('S3Storage', () => {
  const objects = new Map<string, { body: Buffer; type: string | undefined }>();
  const requests: { method: string; url: string; authorization: string }[] = [];
  let server: Server;
  let storage: S3Storage;

  beforeAll(async () => {
    server = createServer((request, response) => {
      const chunks: Buffer[] = [];
      request.on('data', (chunk: Buffer) => chunks.push(chunk));
      request.on('end', () => {
        const key = (request.url ?? '').split('?')[0] ?? '';
        requests.push({
          method: request.method ?? '',
          url: key,
          authorization: request.headers.authorization ?? '',
        });
        if (request.method === 'PUT') {
          objects.set(key, { body: Buffer.concat(chunks), type: request.headers['content-type'] });
          response.writeHead(200).end();
        } else if (request.method === 'DELETE') {
          objects.delete(key);
          response.writeHead(204).end();
        } else if (objects.has(key)) {
          response.writeHead(200, { 'content-type': 'image/jpeg' }).end(objects.get(key)?.body);
        } else {
          response
            .writeHead(404, { 'content-type': 'application/xml' })
            .end('<Error><Code>NoSuchKey</Code><Message>Missing</Message></Error>');
        }
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    storage = new S3Storage({
      endpoint: `http://127.0.0.1:${(server.address() as AddressInfo).port}/storage/v1/s3`,
      region: 'ap-south-1',
      bucket: 'cv-photos',
      accessKeyId: 'key-id',
      secretAccessKey: 'secret',
    });
  });
  afterAll(() => server.close());

  it('stores, reads and deletes objects', async () => {
    await behavesLikeStorage(storage);
  });

  it('uses signed, path-style requests, which Supabase Storage requires', () => {
    expect(requests.length).toBeGreaterThan(0);
    for (const { url, authorization } of requests) {
      expect(url).toBe('/storage/v1/s3/cv-photos/photos/a/b.jpg');
      expect(authorization).toMatch(/^AWS4-HMAC-SHA256 Credential=key-id\/\d+\/ap-south-1\/s3\//);
    }
  });
});
