# Environment variables

In development, both apps read `.env` in the repository root. `npm run setup` creates it. On a host,
set real environment variables; they take precedence. The API checks them at start and stops with a
list of problems if something is missing or wrong.

## API

| Variable | Default | Notes |
| --- | --- | --- |
| `NODE_ENV` | `development` | Set `production` on the host. It makes the cookie HTTPS-only. Do not put it in `.env`: Vite reads that file and would build the web app with the slower development version of React |
| `PORT` | `4000` | Most hosts set it themselves |
| `DATABASE_URL` | required | `postgresql://…` |
| `DIRECT_DATABASE_URL` | `DATABASE_URL` | For migrations, when `DATABASE_URL` uses a pooler. Not needed with Neon |
| `DATABASE_POOL_SIZE` | `10` | Connections per API process |
| `JWT_ACCESS_SECRET` | required | At least 32 random characters. Changing it makes open pages renew their session |
| `JWT_ACCESS_TTL_SECONDS` | `900` | |
| `REFRESH_TOKEN_TTL_DAYS` | `14` | How long someone stays signed in without visiting |
| `COOKIE_SAME_SITE` | `lax` | `none` only if the browser calls the API on another site |
| `WEB_ORIGINS` | required, except on Vercel | Address of the web app, such as `https://cv.example.com`. Separate several with commas |
| `TRUST_PROXY_HOPS` | `0` | Number of proxies in front of the API. See [Deployment](DEPLOYMENT.md#check-it) |
| `RATE_LIMIT_PER_MINUTE` | `300` | Requests per client address, counted by each running copy of the API. Sign-in is limited to 10 per minute for each address and email, and a password change to 10 for each address |
| `REPORT_TIMEZONE` | `Asia/Kathmandu` | Days and months in reports are counted in this zone |
| `SWAGGER_ENABLED` | `false` | Serves the API reference at `/api/docs`. Leave it off in production |

## Photo storage

| Variable | Default | Notes |
| --- | --- | --- |
| `STORAGE_DRIVER` | `database` | `database`, `s3`, or `local` for a folder. Vercel and most free hosts erase local files |
| `STORAGE_LOCAL_DIR` | `.local/uploads` | For `local` |
| `S3_ENDPOINT` | | For Supabase, Cloudflare R2, MinIO and others. Leave empty for AWS |
| `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | | Required for `s3` |

With `s3`, keep the bucket private. The API checks who is asking and passes the photo on.

## First start

The seed uses these only when the value does not exist yet.

| Variable | Notes |
| --- | --- |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | The first administrator. Remove the password from the host after the first sign-in |
| `INITIAL_CV_PRICE` | In NPR. Default `200`. Later changes are made under Pricing |

## Web app

| Variable | Notes |
| --- | --- |
| `VITE_API_URL` | Leave empty when `/api` is on the web app's own domain, as recommended. Read when building, and visible to everyone |

## Tests

| Variable | Notes |
| --- | --- |
| `TEST_DATABASE_URL` | **Erased by the tests.** The name must end in `_test` |
