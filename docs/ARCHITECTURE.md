# Architecture

```
Browser ── web app (static files)
   │         creates the PDF itself
   │
   └── /api ── NestJS API ── PostgreSQL   accounts, CVs, photos, charges, payments, activity log
```

The web app is static. The browser never talks to the database directly.

On a computer or server, the API runs as a normal process (`main.ts`). On Vercel, it is a function that
is started when requests arrive, possibly several times at once (`serverless.ts`). So nothing that has to
last or be shared may live in memory or on disk: photos and the count of sign-in attempts are in the
database. The setup is the same for both (`configure-app.ts`).

## Who decides what

The API is the only authority. The web app hides what a person may not use, but that is a
convenience: every request is checked again on the server.

- **Identity.** An access token lasts 15 minutes and is kept in memory only. It says who the person is
  and nothing about their role. Role and status are read from the database on every request, so a
  change takes effect at once.
- **Staying signed in.** A refresh token sits in an HttpOnly cookie that only `/api/auth` receives. It
  is replaced at every use. If an old one turns up again later, every session that came from the same
  sign-in ends. A few seconds of grace cover two tabs renewing at once. The database stores only hashes.
- **Ownership.** Users get a 404 for anything that belongs to someone else.
- **Temporary passwords.** Until it is changed, the API refuses everything except changing it.

## Downloads and charges

A CV is charged once, at its first successful download. Everything else is free: writing, previewing,
editing afterwards and downloading again.

1. The browser checks that the CV is complete and waits until the last change is saved.
2. For a first download, it shows the price and asks for confirmation.
3. It creates the PDF. If that fails, the process stops here and the API never hears of it.
4. It calls `POST /api/cvs/:id/download` with the revision the PDF was made from.
5. In one transaction, the API locks the account, checks the revision, records the download and, if
   the CV has no charge yet, creates one at the current price. Unapplied credit pays it first.
6. Only after a successful answer does the browser hand over the file.

Two downloads at the same moment wait for each other at step 5. A unique index on the CV in the
charges table is the last line of defence.

### What this does not prevent

- The PDF is made in the browser, as the specification asks. Someone with developer skills can produce
  a PDF without reporting a download. The preview carries a watermark, which stops casual copying
  only. Closing this gap means creating PDFs on the server.
- A billed CV can be edited into a CV for another person at no charge, because the rule is one charge
  per CV. The name on the CV is stored with every download, and administrators can see it on the CV's
  page.

## Money

- Amounts are whole paisa (NPR 200.00 is `20000`). There are no fractions to round.
- `BillingService` is the only code that creates charges or allocates payments. Each of its
  transactions first locks the user's account, so two operations on one account never overlap.
- A charge keeps the price of its day. Changing the price adds a row to the price history.
- A payment settles the oldest charges first, unless the administrator chooses amounts. What is left
  over stays as credit and pays the next charge.
- Charges, payments, allocations and the activity log cannot be deleted. A payment recorded by mistake
  therefore cannot be removed either. The specification has no correction feature; a reversing entry
  would be the way to add one.

## Saving a CV

The editor saves about a second after the last change. All writes go through one queue, so they never
overtake each other. Each carries the revision it started from. If another window saved in between, the
API answers 409 and the person chooses which version to keep. Without a connection, the editor keeps
the changes in the open page and tries again.

An unfinished CV can be saved. The stricter rules apply only to downloading. Both sets are in
`packages/shared/src/cv.ts` and used by the web app and the API.

## PDF templates

The templates are React components in `apps/web/src/features/cvs/pdf`. The preview shows the
generated PDF itself, so it cannot differ from the download. The PDF engine and its fonts load when a
CV is opened, not at sign-in.

Text is real text: it can be selected, searched and read by applicant tracking systems. The fonts
cover Latin, Greek, Cyrillic, Vietnamese and Devanagari. Other scripts, such as Arabic or Chinese,
need a further font in `fonts.ts`.

To add a template, add its key to `TEMPLATE_KEYS` in `packages/shared`, write its component, register
it in `document.tsx`, and describe it in `apps/api/src/database/reference-data.ts`. Then run the seed
again.

## Reading the code

| Where | What |
| --- | --- |
| `apps/api/src/<area>` | One module per area: a thin controller and a service with the logic |
| `apps/api/src/configure-app.ts` | Security headers, CORS, validation, API reference |
| `apps/web/src/routes` | One file per page |
| `apps/web/src/features` | Components and logic by area |
| `apps/web/src/services` | All calls to the API |
| `apps/web/src/features/cvs/editor/save-queue.ts` | The save queue |
