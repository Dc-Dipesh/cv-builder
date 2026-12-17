# Deployment

| Part | Host |
| --- | --- |
| Web app and API | One Vercel project |
| Database and photos | Neon |

The web app is static files. The API is one Vercel Function, [`api/index.js`](../api/index.js), that answers
everything under `/api`. Both are on the same domain, so the sign-in cookie works in every browser. The
function runs in Singapore (`sin1` in [`vercel.json`](../vercel.json)), next to the database. If the
database moves, change both.

## Before customers depend on it

Checked in December 2026. These terms change, so look at the linked pages.

- **Vercel's Hobby plan is for non-commercial, personal use only**
  ([Hobby plan](https://vercel.com/docs/plans/hobby)). This app charges people, so it needs Pro.
- **Neon's free plan** has 1 GB of storage and 100 compute hours per project and month. It sleeps after
  5 minutes, and the next visitor waits a moment while it wakes. Its history reaches back 6 hours, which
  does not replace a backup ([plans](https://neon.com/docs/introduction/plans)).

## Deploy a new version

```sh
vercel deploy --prod
```

This uploads the working folder, builds it, applies new database migrations, runs the seed, and then
switches the live address to the new version. The seed only adds what is missing. If a step fails, the old
version stays live.

[`.vercelignore`](../.vercelignore) decides what is uploaded. Check it with `vercel deploy --dry` after
adding folders with private files: Vercel does not read `.gitignore` here.

Migrations run while the old version still serves visitors, so write them in a way that it can live with.
To go back, use Instant Rollback in Vercel. Migrations are not undone.

## Set it up from nothing

1. Create a Neon project and connect this folder to it. See [Database](DATABASE.md#neon).
2. Create the tables and the first administrator: `npm run db:migrate`, then `npm run db:seed`. The seed
   takes the administrator from `.env`. Vercel never needs that password.
3. Run `vercel link`, then add these with `vercel env add <name> production`:

   | Variable | Value |
   | --- | --- |
   | `DATABASE_URL` | Neon's pooled connection string, as a secret |
   | `JWT_ACCESS_SECRET` | At least 32 random characters, as a secret. Not the one from `.env` |
   | `TRUST_PROXY_HOPS` | `1` |
   | `DATABASE_POOL_SIZE` | `5` |
   | `NODE_OPTIONS` | `--experimental-require-module`. Without it the API stops with `ERR_REQUIRE_ESM` |

   Add them for production only. A preview would otherwise work on the live data.
4. Run `vercel deploy --prod`.

The API learns its own address from Vercel. After adding a domain, deploy once more so that it knows the
new one. Set `WEB_ORIGINS` only if the web app is served from somewhere else as well.

## Check it

1. `https://<address>/api/health` shows `"status":"ok"`.
2. Sign in as the first administrator and change the password.
3. Open the activity log. **The address of your sign-in must be your own public IP address.** If every
   entry shows the same foreign address, `TRUST_PROXY_HOPS` is wrong, and all visitors share one rate limit.
4. Create a test user, write a CV with a photo, and download it twice. There must be one charge.
5. Set up backups. See [Database](DATABASE.md#backups).

## Another host

Any host for Node.js 22 or 24 can run the API as a normal server, and any static host that forwards `/api`
can serve `apps/web/dist`. Set `NODE_ENV=production` and the [variables](ENVIRONMENT.md).

| Step | Command |
| --- | --- |
| Build | `npm ci --include=dev && npm run build` |
| Release | `npm run db:migrate && node apps/api/dist/database/seed.js` |
| Start | `npm run start:api` |

## If something does not work

| What you see | Likely cause |
| --- | --- |
| Every `/api` address answers 500 | The API cannot start. `vercel logs` shows why, for example "Invalid environment configuration" with the names of the variables |
| Signing in works, but every reload asks for it again | The address is not one the API knows. Deploy once more after adding a domain |
| The first page after a quiet time is slow | The API and Neon are waking up |
| A photo is refused as too large | It is over 4 MB and the browser could not make it smaller |
