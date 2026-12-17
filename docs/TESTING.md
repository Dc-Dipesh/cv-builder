# Testing

```sh
npm run db:start     # the API tests need PostgreSQL
npm test             # shared, API and web
npm run build && npm run test:e2e
```

| Suite | Where | What it covers |
| --- | --- | --- |
| Shared | `packages/shared/src/*.spec.ts` | Money and the CV schemas |
| API, unit | `apps/api/src/**/*.spec.ts` | Allocation, CSV, configuration, storage |
| API, integration | `apps/api/test` | Real HTTP against a real database: sign-in, sessions, permissions, CVs, downloads, charges, payments, reports |
| Web, components | `apps/web/test`, `apps/web/src/**/*.spec.*` | Whole pages with a simulated API: guards, forms, editor, saving, conflicts, order of steps in a download |
| Web, PDF | `apps/web/test/pdf.spec.tsx` | Real PDFs from every template: text, page breaks, long words, scripts |
| End to end | `e2e/platform.spec.ts` | The production build in Chrome, from creating a user to settling the bill |

Some points worth knowing:

- The permission test reads its list of endpoints from the running API. A new endpoint without a role
  check fails it.
- The tests for simultaneous downloads and payments send real parallel requests to PostgreSQL.
- The end-to-end test uses the installed Chrome, so there is nothing to download. It starts its own API
  and web server on ports 4100 and 4174 and creates its own database, with `_e2e_test` in the name.
- After a failed end-to-end run, screenshots and traces are in `.local/e2e-results`.
- To look at the PDFs from the PDF tests, set `PDF_OUTPUT_DIR` to a folder.

Not covered: a real S3 provider (the storage test uses a local stand-in), and browsers other than
Chrome.
