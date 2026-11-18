# Landfall API

REST API for the Landfall study-abroad platform, built with NestJS 11, TypeORM and MySQL.

Modules: authentication · users & roles · profiles · schools · programs · scholarships ·
applications · documents · payments (Paystack + Stripe) · recommendations ·
notifications (FCM push) · dashboards · blog (posts, comments, tags, categories).

## Getting started

```bash
docker compose up -d          # from the repo root: MySQL :3307 + mail catcher :1025/:8025
cp .env.example .env          # then fill in the values
npm install
npm run migration:run         # create the schema
npm run seed                  # reference data
npm run dev                   # http://localhost:8002 — Swagger at /api/docs (non-production)
```

All routes live under `/api/v1`. Liveness probe: `GET /api/v1/health`.

### Database

The schema is managed **only** by migrations (`synchronize` is off unless you opt in with
`DB_SYNC=true` in development, and is always off in production).

```bash
npm run build
npm run migration:generate -- src/database/migrations/<Name>   # after changing entities
npm run migration:run
npm run migration:revert
```

* `npm run seed` — reference data (countries, degree types, fields of study). Safe to re-run.
* `npm run seed:demo` — sample blog content for local development. Wipes blog tables; refuses to
  run when `NODE_ENV=production`.
* The six roles are created automatically on boot (`src/database/role.seeder.ts`). Role ids are
  assigned by the database — clients must use `GET /users/roles`, never hard-code ids.

### First admin account

`POST /api/v1/auth/register` is open **only until a `SUPER_ADMIN` exists**; the first account
it creates is always `SUPER_ADMIN` (and is pre-verified). After that it requires a `SUPER_ADMIN`
bearer token. Students register themselves through `POST /api/v1/auth/signup`.

## Authentication & authorization

* Every route requires a JWT unless marked `@Public()` (deny-by-default global guard).
* `accessToken` (default 1h) authenticates requests; `refreshToken` (default 30d) is only accepted
  by `POST /auth/refresh`. Changing or resetting a password revokes all earlier tokens.
* Email verification: `POST /auth/signup` emails a link; `POST /auth/verify-email` takes
  `{ email, token }`; `POST /auth/resend-verification` re-sends it. Unverified students can browse
  and edit their profile but cannot apply or pay. Accounts created by a `SUPER_ADMIN` are pre-verified.
* Password reset: `POST /auth/forgot-password` emails a 6-digit code (10 min, 5 attempts);
  `POST /auth/reset-password` takes `{ email, token, newPassword }`.
* Roles: `STUDENT`, `ADMIN`, `SUPER_ADMIN`, `CONTENT_ADMIN`, `APPLICATION_MANAGER`, `FINANCE_ADMIN`.
  Only a `SUPER_ADMIN` can grant or remove `ADMIN`/`SUPER_ADMIN`.

## Payments

Fees are **invoices set by staff**; a student can never choose or change an amount.

1. Finance/admin raises an invoice: `POST /payments/admin/invoices` (`userId`, optional `applicationId`,
   `paymentType`, `amount` in minor units, `currency`, `description`). The student is notified.
2. The student pays it, either:
   * **online** — `POST /payments/:id/pay`. NGN → Paystack (redirect to `authorizationUrl`, Paystack
     returns to `/portal/payments/callback`); USD/GBP/EUR/CAD/AUD → Stripe (`clientSecret` for Stripe Elements).
     Safe to call again to retry a failed attempt.
   * **bank transfer** — `POST /payments/:id/bank-transfer` (multipart: `manualReference`, optional
     `bankName`, optional `proof` PDF/JPG/PNG ≤ 5 MB). Staff confirm via `PATCH /payments/admin/:id/status`.
3. A payment is only marked `PAID` when the gateway reports the same amount and currency as the invoice.
   Webhooks: `POST /api/v1/payments/webhook/paystack` and `/webhook/stripe` (signatures verified).

Paying requires a verified email.

## Applications

A student applies to a **program**, optionally with a **scholarship** (`scholarshipId` may be omitted).
Attached documents are the student's own uploads referenced by id (`documentIds`), never URLs.
Staff move applications through a fixed workflow: submitted → under review → shortlisted →
interview → accepted/rejected; terminal states are final.

## Private files

Student documents and payment proofs are stored as private (`authenticated`) Cloudinary assets and
are only reachable through short-lived signed links, e.g. `GET /documents/my/:id/download`,
`GET /documents/admin/:id/download`, `GET /payments/my/:id/proof`.

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start with watch mode |
| `npm run build` / `npm run start:prod` | Compile to `dist/` and run it |
| `npm run migration:*` | TypeORM migrations (`migration:run:prod` runs from compiled `dist/`, used in Docker) |
| `npm run seed` / `npm run seed:demo` | Reference data / demo blog content |
| `npm test` | Unit tests |

## Conventions worth knowing

* MySQL `bigint` columns (all ids) are returned as **strings** by the driver — compare with `Number()`.
* Query-string booleans must use `@Transform(toBoolean)` (`common/transformers`). The global pipe
  runs with `enableImplicitConversion`, which turns `"false"` into `true` before custom transforms see it.
* Internal fields (`reviewerNotes`, `adminNotes`) use `@Expose({ groups: ['admin'] })` and are only
  serialized on handlers decorated with `@SerializeOptions({ groups: ['admin'] })`.
* Boolean columns are declared `type: 'boolean'` (not `tinyint` + width) so migrations don't drift.
