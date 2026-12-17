# Database

PostgreSQL, through Prisma. The schema is in `apps/api/prisma/schema.prisma`.

| Table | Contents |
| --- | --- |
| `roles` | `ADMIN` and `USER` |
| `users` | Accounts. `token_version` goes up to invalidate access tokens already issued |
| `refresh_tokens` | Hashes of refresh tokens, grouped by sign-in |
| `cv_templates` | Name, colour and status of each template. The layouts are in the web app |
| `cvs` | Each CV. Its content is one JSON document, checked by the shared schema |
| `cv_downloads` | Every download, with the revision and the name on the CV at that time |
| `cv_charges` | One charge per CV, with the price of that day |
| `payments` | Money received, entered by an administrator |
| `payment_allocations` | Which payment paid how much of which charge |
| `pricing_settings` | All prices so far. The newest applies |
| `audit_logs` | The activity log |

## Rules the database enforces

These hold even if the application has a bug or someone runs SQL by hand.

- A CV has at most one charge, and a download belongs to at most one charge.
- A charge cannot be paid beyond its amount. A payment cannot be allocated beyond its amount.
- A payment form that is sent twice is recorded once.
- Charges, payments, downloads, allocations and activity log entries cannot be deleted. Apart from
  downloads, they cannot be changed either. Only the running totals of what is paid and allocated move.
- A user or CV with financial history cannot be deleted.

To erase a person's data on request, anonymise the account and the CV content instead of deleting the
rows. There is no screen for this.

## Migrations

```sh
npm run db:migrate                                              # apply, also in production
npm run db:migrate:dev -w @europass/api -- --name what_changed  # create, in development
```

The checks and triggers are written by hand in the first migration, because Prisma's schema cannot
express them. Keep them in mind when a later migration recreates one of those tables.

Migrations need a direct connection. If `DATABASE_URL` goes through a transaction pooler, set
`DIRECT_DATABASE_URL` as well.

## Backups

Nothing in this project backs up the database. Before real use, turn on the provider's backups or
schedule `pg_dump`, and try a restore once. The photos are in the S3 bucket and need their own copy.
