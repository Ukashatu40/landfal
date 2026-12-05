# Landfall

Study-abroad platform. Students find programs and scholarships, build applications, upload
documents and pay fees; staff review applications and documents, raise fees and publish content.

```
api/   NestJS 11 + TypeORM + MySQL REST API
web/   Next.js site, student portal and admin console
scripts/rename-brand.sh   rename the product everywhere (preview by default)
docker-compose.yml        MySQL + mail catcher for development, and the full stack (profile `app`)
```

## Run it locally

**Option A — everything in containers**

```bash
docker compose --profile app up --build
```

Web http://localhost:3000 · API http://localhost:8002 · emails http://localhost:8025.
Secrets here are local-only placeholders; export real ones (e.g. `STRIPE_SECRET_KEY`) to override.

**Option B — services in Docker, code on your machine** (best for development)

```bash
docker compose up -d                  # MySQL :3307 and a mail catcher
cd api && cp .env.example .env        # DB/SMTP defaults already match docker-compose
npm install && npm run migration:run && npm run seed && npm run dev      # http://localhost:8002
cd ../web && cp .env.example .env.local && npm install && npm run dev    # http://localhost:3000
```

Optional sample content (fictional schools, programs, scholarships, articles): `npm run seed:demo` in `api/`.

### First admin

Call `POST /api/v1/auth/register` once. While no `SUPER_ADMIN` exists, the first account it creates
is always a `SUPER_ADMIN`. After that, only a super admin can create staff (people page or API).

## Who can do what

| Role | Area |
| --- | --- |
| `STUDENT` | portal: profile, documents, applications, payments, notifications |
| `APPLICATION_MANAGER` | review applications and documents |
| `FINANCE_ADMIN` | raise fees, confirm bank transfers |
| `CONTENT_ADMIN` | schools, programs, scholarships, journal |
| `ADMIN` | all of the above, announcements, people (not other admins) |
| `SUPER_ADMIN` | everything, including granting admin roles |

## Deploying

For a $0 setup (Vercel + Render + TiDB Cloud + Brevo), follow [`docs/deploy-free.md`](docs/deploy-free.md).

Both apps have production Dockerfiles (non-root, health-checked). Run `npm run migration:run:prod`
(or the `migrate` service) before starting a new API version. Production mode requires real
Firebase credentials, and `synchronize` is always off. Terminate TLS in front of the web app (auth
cookies are `Secure`), and set `TRUST_PROXY=true` on the API so rate limits see real client IPs.

Details: [`api/README.md`](api/README.md) · [`web/README.md`](web/README.md)
