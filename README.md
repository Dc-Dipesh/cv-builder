# Europass CV platform

A private web app for writing Europass-style CVs. Administrators create the accounts. Users write
CVs and download them as PDF. Each CV is charged once, at its first download, and administrators
record the payments.

There is no public registration.

## Run it on your machine

You need Node.js 22.18 or newer and PostgreSQL 14 or newer. PostgreSQL only has to be installed: the
scripts run a separate database for this project on port 5433 and leave any other one alone.

```sh
npm install
npm run setup        # creates .env with random secrets, unless it already has content
npm run db:start     # starts the project's own PostgreSQL
npm run db:migrate   # creates the tables
npm run db:seed      # adds the roles, templates, first price and first administrator
npm run dev          # web app on http://localhost:5173, API on http://localhost:4000
```

Sign in with `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env`, then change the password under Settings.
With `SWAGGER_ENABLED=true`, the API reference is at <http://localhost:4000/api/docs>.

To let others on your network use it, add your address to `WEB_ORIGINS` in `.env`, such as
`http://localhost:5173,http://192.168.1.20:5173`, and start it with `npm run dev:lan`. This is for trying
it out: the connection is not encrypted, so passwords can be read by others on that network.

To use another PostgreSQL, set `DATABASE_URL` in `.env`. Only the tests need `db:start` then. For Neon, see
[Database](docs/DATABASE.md#neon).

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs everything and reloads on changes |
| `npm run build` | Production build of the API and the web app |
| `npm test` | Unit, component and integration tests. Needs `db:start` |
| `npm run test:e2e` | The whole flow in Chrome, on the production build. Run `build` first |
| `npm run typecheck`, `npm run lint` | Static checks |
| `npm run db:stop`, `npm run db:status` | Stops or checks the project's PostgreSQL |

## Layout

| Folder | Contents |
| --- | --- |
| `apps/web` | React app: Vite, TanStack Router and Query, Tailwind, shadcn/ui |
| `apps/api` | NestJS REST API with Prisma and PostgreSQL |
| `packages/shared` | Schemas, types and money functions that both sides use |
| `api` | One file that runs the API on Vercel |
| `e2e` | Playwright tests of the complete system |
| `docs` | The documents below |

## Documentation

- [Architecture](docs/ARCHITECTURE.md): how it fits together, and how downloads and billing work
- [Database](docs/DATABASE.md): tables, rules the database enforces, migrations
- [API](docs/API.md): every endpoint and who may call it
- [Environment variables](docs/ENVIRONMENT.md)
- [Testing](docs/TESTING.md)
- [Deployment](docs/DEPLOYMENT.md): step by step, with the limits of the free plans
