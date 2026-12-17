# API

Everything is under `/api` and speaks JSON, apart from photos and CSV exports. For request and response
fields, set `SWAGGER_ENABLED=true` and open `/api/docs`.

## Signing in

`POST /api/auth/login` answers with an access token and sets the refresh cookie. Send the token as
`Authorization: Bearer <token>`. When it expires, call `POST /api/auth/refresh`.

## Conventions

- Amounts are integers in paisa: NPR 200.00 is `20000`.
- Lists take `page` and `pageSize`, and answer `{ items, total, page, pageSize }`.
- Errors have one shape. Programs should look at `code`, people at `message`:

```json
{
  "statusCode": 422,
  "code": "CV_INCOMPLETE",
  "message": "…",
  "details": [{ "path": "personal.firstName", "message": "First name is required" }]
}
```

- Someone else's CV answers 404, not 403, so its existence stays private.
- No answer may be cached (`Cache-Control: no-store`).

## Endpoints

### Everyone

| Request | Purpose |
| --- | --- |
| `GET /api/health` | 200 when the API and its database work, otherwise 503 |
| `POST /api/auth/login` | Sign in |
| `POST /api/auth/refresh` | New access token from the refresh cookie |
| `POST /api/auth/logout` | Sign out and revoke the session |

### Anyone signed in

| Request | Purpose |
| --- | --- |
| `GET /api/auth/me` | The account |
| `POST /api/auth/change-password` | Change the password, and sign out other devices |
| `GET /api/pricing` | Current price |
| `GET /api/cv-templates` | Templates to choose from |
| `GET /api/billing/me` | Own balance and totals |
| `GET /api/billing/me/transactions` | Own charges and payments |
| `GET /api/cvs/:id` | One CV. Users see their own, administrators any |
| `GET /api/cvs/:id/photo` | Its photo |
| `GET /api/cvs/:id/downloads` | Its downloads |

### Users

| Request | Purpose |
| --- | --- |
| `GET /api/cvs` | Own CVs |
| `POST /api/cvs` | New draft |
| `PATCH /api/cvs/:id` | Save. Needs the current `revision`, otherwise 409 |
| `DELETE /api/cvs/:id` | Delete a draft, or archive a billed CV |
| `POST /api/cvs/:id/restore` | Take it out of the archive |
| `POST /api/cvs/:id/photo` | Upload a photo as multipart form data |
| `DELETE /api/cvs/:id/photo` | Remove the photo |
| `POST /api/cvs/:id/download` | Record a download, and charge for the first |

### Administrators

| Request | Purpose |
| --- | --- |
| `GET /api/users` | Search accounts |
| `POST /api/users` | Create an account |
| `GET /api/users/:id` | One account |
| `PATCH /api/users/:id` | Edit it |
| `PATCH /api/users/:id/status` | Activate or deactivate |
| `POST /api/users/:id/reset-password` | Set a new password |
| `GET /api/admin/users/:id/cvs` | CVs of one user |
| `GET /api/admin/cvs` | All CVs, grouped by user |
| `GET /api/admin/billing` | Balances of all users |
| `GET /api/admin/billing/users/:id` | Balance and unpaid charges of one user |
| `GET /api/admin/billing/users/:id/transactions` | Their charges and payments |
| `GET /api/admin/payments` | Search payments |
| `POST /api/admin/payments` | Record a payment |
| `GET /api/admin/payments/:id` | One payment and what it paid |
| `PATCH /api/admin/pricing` | Set a new price |
| `GET /api/admin/pricing/history` | All prices so far |
| `PATCH /api/admin/cv-templates/:id` | Edit a template |
| `GET /api/admin/reports/overview` | Totals and the last 12 months |
| `GET /api/admin/reports/financial` | Charges and payments in a period |
| `GET /api/admin/reports/users` | Totals by user |
| `GET /api/admin/reports/export` | CSV: `monthly`, `charges`, `payments` or `users` |
| `GET /api/admin/audit-logs` | Activity log |
