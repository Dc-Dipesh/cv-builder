# Deployment

| Part | Suggested host | Other options |
| --- | --- | --- |
| Web app | Vercel | Any static host that can forward `/api` |
| API | Render | Any host for long-running Node.js 22 |
| Database | Neon | Supabase, or any PostgreSQL 14 or newer |
| Photos | Supabase Storage | Any S3-compatible service |

The API is a normal server process. It does not run on Vercel.

## Before you choose the free plans

Checked in December 2026. Look at the linked pages before you decide, because these terms change.

- **Vercel Hobby is for non-commercial, personal use only**, and commercial use needs a paid plan
  ([Hobby plan](https://vercel.com/docs/plans/hobby)). This app charges people, so use Pro, ask Vercel,
  or choose another static host.
- **Render's free service sleeps after 15 minutes** without requests and takes about a minute to wake
  up. The first person in the morning waits that long. It also loses local files, which is why photos
  need S3 ([limits](https://render.com/docs/free)).
- **Do not use Render's free PostgreSQL.** It expires after 30 days and is then deleted.
- **Neon's free plan** has 1 GB of storage and 100 compute hours per project and month. It sleeps after
  5 minutes and wakes by itself. Its history reaches back 6 hours, so it does not replace a backup
  ([plans](https://neon.com/docs/introduction/plans)).
- **Supabase's free plan** has a 500 MB database, 1 GB of files and no automatic backups. It **pauses a
  project after a week without activity**, and photos stop working until someone resumes it
  ([pricing](https://supabase.com/pricing)).

The smallest paid setup worth considering once people depend on it: an API that does not sleep, and a
database with daily backups.

## 1. Database and storage

1. Create a Neon project in a region near the API. Copy the pooled connection string for
   `DATABASE_URL`. Leave `DIRECT_DATABASE_URL` empty: it is worked out from the pooled one.
2. In Supabase, create a **private** bucket. Under the storage settings, enable the S3 connection and
   create an access key. This gives you the endpoint, region, key and secret.

## 2. API on Render

1. Push the repository to GitHub or GitLab. Check that `.env` is not in it.
2. In Render, choose New, then Blueprint, and select the repository. It reads
   [`render.yaml`](../render.yaml) and asks for the missing values.
3. For `WEB_ORIGINS`, enter the address the web app will have, such as `https://cv.example.com`. You can
   correct it after step 3.
4. Deploy. At each start the service applies migrations and runs the seed. The seed only adds what is
   missing.
5. Open `https://<your-service>.onrender.com/api/health`. It should show `"status":"ok"`.

On another host, use these commands. Development packages are needed for the build.

| Step | Command |
| --- | --- |
| Build | `npm ci --include=dev && npm run build:api` |
| Release | `npm run db:migrate && node apps/api/dist/database/seed.js` |
| Start | `npm run start:api` |

## 3. Web app on Vercel

1. In [`vercel.json`](../vercel.json), replace `replace-with-your-api-host.invalid` with the address of
   the API, and push.
2. Import the repository in Vercel. Leave the root directory as it is. `vercel.json` sets the commands.
   No environment variables are needed.
3. Deploy, and make sure `WEB_ORIGINS` on the API is exactly the address people use.

Vercel forwards `/api` to the API. For the browser, everything is on one domain, so the sign-in cookie
works in every browser, and CORS plays no part.

**If the web app has to call the API on another domain**, set `VITE_API_URL` to the API's address when
building, set `COOKIE_SAME_SITE=none`, list the web app in `WEB_ORIGINS`, and add the API's address to
`connect-src` and `img-src` in the content security policy in `vercel.json`. Safari blocks such cookies
by default, and people would have to sign in after every reload. Two subdomains of your own domain, such
as `cv.example.com` and `api.example.com`, avoid that, and `COOKIE_SAME_SITE` can stay `lax`.

## 4. Check it

1. Sign in as the first administrator and change the password. Then remove `ADMIN_PASSWORD` from the
   host.
2. Open the activity log. **The address of your sign-in must be your own public IP address.** If every
   entry shows the same foreign address, adjust `TRUST_PROXY_HOPS`: raise it by one and sign in again.
   With a wrong value, all visitors share one rate limit. Do not set it higher than needed, or visitors
   could fake their address.
3. Set the price under Pricing.
4. Create a test user, write a CV with a photo, and download it twice. There must be one charge.
5. Set up backups. See [Database](DATABASE.md#backups).

## Updates

Push to the main branch. Both hosts rebuild, and the API applies new migrations at its start. Deploy the
API first when the web app needs something new from it.

To go back, redeploy the previous version on the host. Migrations are not undone, so write them in a way
that the previous version can still run with.

## If something does not work

| What you see | Likely cause |
| --- | --- |
| The web app says it cannot reach the server | The API is waking up, or the address in `vercel.json` is wrong |
| Signing in works, but every reload asks for it again | `WEB_ORIGINS` does not match the address exactly, including `https://`, or the cookie crosses domains (see step 3) |
| The API stops at once with "Invalid environment configuration" | The lines below it name the variables |
| Photos fail to upload | `STORAGE_DRIVER` or the S3 values. A paused Supabase project looks the same |
