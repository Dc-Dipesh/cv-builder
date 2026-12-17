import { loadEnvFiles } from '../../src/config/env.js';

/** The suite empties this database, so it refuses anything not clearly meant for tests. */
export function testDatabaseUrl(): string {
  loadEnvFiles();
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error('Set TEST_DATABASE_URL to run the integration tests');
  const name = new URL(url).pathname.slice(1);
  if (!name.endsWith('_test')) {
    throw new Error(`TEST_DATABASE_URL points at "${name}"; its name must end in _test`);
  }
  return url;
}
