// Starts the built API on an empty, freshly migrated and seeded database.
import { execFileSync, spawn } from 'node:child_process';
import { join } from 'node:path';
import pg from 'pg';
import { apiEnvironment, root } from './environment.mjs';

const env = apiEnvironment();
const target = new URL(env.DATABASE_URL);
const database = target.pathname.slice(1);

const maintenance = new URL(target);
maintenance.pathname = '/postgres';
const client = new pg.Client({ connectionString: maintenance.href });
await client.connect();
await client.query(`DROP DATABASE IF EXISTS "${database}" WITH (FORCE)`);
await client.query(`CREATE DATABASE "${database}"`);
await client.end();

const api = join(root, 'apps', 'api');
const run = (script, ...args) =>
  execFileSync(process.execPath, [script, ...args], { cwd: api, env, stdio: 'inherit' });
run(join(root, 'node_modules', 'prisma', 'build', 'index.js'), 'migrate', 'deploy');
run('dist/database/seed.js');

const server = spawn(process.execPath, ['dist/main.js'], { cwd: api, env, stdio: 'inherit' });
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.kill());
server.on('exit', (code) => process.exit(code ?? 0));
