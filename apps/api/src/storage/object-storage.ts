/** Where uploaded files live. Callers never learn which provider is behind it. */
export abstract class ObjectStorage {
  abstract put(key: string, body: Buffer, contentType: string): Promise<void>;
  /** Null when the object does not exist. */
  abstract get(key: string): Promise<Buffer | null>;
  /** Succeeds when the object is already gone. */
  abstract delete(key: string): Promise<void>;
}
