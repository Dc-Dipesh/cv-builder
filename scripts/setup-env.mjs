// Creates .env from .env.example with freshly generated secrets.
// Never touches a .env that already has content.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const target = join(root, '.env');

if (existsSync(target) && readFileSync(target, 'utf8').trim() !== '') {
  console.log('.env already has content; leaving it unchanged.');
  process.exit(0);
}

const secret = (bytes) => randomBytes(bytes).toString('base64url');
const databasePassword = secret(18);
// Meets the password policy whatever the random part contains.
const adminPassword = `${secret(12)}-Aa1`;

const content = readFileSync(join(root, '.env.example'), 'utf8')
  .replaceAll('<database-password>', databasePassword)
  .replaceAll('<random-secret>', secret(48))
  .replaceAll('<initial-admin-password>', adminPassword);
writeFileSync(target, content, { mode: 0o600 });

console.log('Created .env with generated secrets.');
console.log('The first administrator is ADMIN_EMAIL / ADMIN_PASSWORD in that file.');
console.log('Change ADMIN_EMAIL before you run "npm run db:seed" if you want a different address.');
