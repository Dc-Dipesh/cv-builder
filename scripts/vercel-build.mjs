// What Vercel runs for every deployment.
import { execSync } from 'node:child_process';

const run = (command) => execSync(command, { stdio: 'inherit' });

run('npm run build');
// Preview deployments must not touch the live database.
if (process.env.VERCEL_ENV === 'production') {
  run('npm run db:migrate');
  run('node apps/api/dist/database/seed.js');
}
