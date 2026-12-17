// Runs a private PostgreSQL cluster for development and tests in .local/pgdata.
// It uses the PostgreSQL binaries already installed on this machine but is entirely
// separate from any existing PostgreSQL service: its own data, port and password.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
config({ path: join(root, '.env'), quiet: true });

const dataDir = join(root, '.local', 'pgdata');
const logFile = join(root, '.local', 'postgres.log');
const exe = process.platform === 'win32' ? '.exe' : '';

function findBinDir() {
  const candidates = [process.env.PG_BIN];
  for (const base of ['C:/Program Files/PostgreSQL', '/usr/lib/postgresql']) {
    if (!existsSync(base)) continue;
    const versions = readdirSync(base).toSorted((a, b) => Number(b) - Number(a));
    candidates.push(...versions.map((version) => join(base, version, 'bin')));
  }
  candidates.push('/opt/homebrew/opt/postgresql@17/bin', '/usr/local/bin', '/usr/bin');
  const found = candidates.find((dir) => dir && existsSync(join(dir, `initdb${exe}`)));
  if (!found) {
    console.error(
      'PostgreSQL binaries not found. Install PostgreSQL 14+, or set PG_BIN to its bin folder,\n' +
        'or skip this script and point DATABASE_URL at any PostgreSQL database.',
    );
    process.exit(1);
  }
  return found;
}

/** Null when the variable is empty or names a database elsewhere, such as Neon. */
function localUrl(name) {
  const value = process.env[name];
  if (!value) return null;
  const url = new URL(value);
  if (!['127.0.0.1', 'localhost'].includes(url.hostname)) return null;
  return {
    port: url.port || '5432',
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: url.pathname.slice(1),
  };
}

const bin = findBinDir();
const tool = (name) => join(bin, `${name}${exe}`);
const isRunning = () =>
  existsSync(dataDir) && spawnSync(tool('pg_ctl'), ['status', '-D', dataDir]).status === 0;

function start() {
  // The app may use a hosted database while the tests keep using this one.
  const databases = ['DATABASE_URL', 'TEST_DATABASE_URL'].map(localUrl).filter(Boolean);
  const [main] = databases;
  if (!main) {
    console.error(
      'Neither DATABASE_URL nor TEST_DATABASE_URL points at this machine. Nothing to start.\n' +
        'If .env is missing, run "npm run setup" first.',
    );
    process.exit(1);
  }
  if (!existsSync(join(dataDir, 'PG_VERSION'))) {
    mkdirSync(join(root, '.local'), { recursive: true });
    const passwordFile = join(root, '.local', 'pgpass.tmp');
    writeFileSync(passwordFile, main.password);
    try {
      execFileSync(
        tool('initdb'),
        ['-D', dataDir, '-U', main.user, '-A', 'scram-sha-256', '--pwfile', passwordFile]
          .concat(['-E', 'UTF8', '--locale=C']),
        { stdio: ['ignore', 'ignore', 'inherit'] },
      );
    } finally {
      rmSync(passwordFile, { force: true });
    }
    console.log('Created a local PostgreSQL cluster in .local/pgdata');
  }
  if (isRunning()) {
    console.log(`PostgreSQL is already running on port ${main.port}`);
  } else {
    execFileSync(
      tool('pg_ctl'),
      ['start', '-w', '-D', dataDir, '-l', logFile, '-o', `-p ${main.port} -h 127.0.0.1`],
      { stdio: 'ignore' },
    );
    console.log(`PostgreSQL started on port ${main.port}`);
  }
  const env = { ...process.env, PGPASSWORD: main.password };
  const connection = ['-h', '127.0.0.1', '-p', main.port, '-U', main.user];
  for (const { database } of databases) {
    const query = `SELECT 1 FROM pg_database WHERE datname = '${database.replaceAll("'", "''")}'`;
    const exists = execFileSync(tool('psql'), [...connection, '-d', 'postgres', '-tAc', query], {
      env,
    });
    if (exists.toString().trim() === '1') continue;
    execFileSync(tool('createdb'), [...connection, database], { env, stdio: 'inherit' });
    console.log(`Created database ${database}`);
  }
}

const command = process.argv[2];
if (command === 'start') start();
else if (command === 'stop') {
  if (isRunning()) execFileSync(tool('pg_ctl'), ['stop', '-m', 'fast', '-D', dataDir]);
  console.log('PostgreSQL stopped');
} else if (command === 'status') console.log(isRunning() ? 'running' : 'stopped');
else {
  console.error('Usage: node scripts/local-db.mjs start|stop|status');
  process.exit(1);
}
