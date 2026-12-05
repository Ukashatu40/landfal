# Free deployment

| Part | Host | Free tier, as checked Dec 2026 |
| --- | --- | --- |
| Web (Next.js) | Vercel Hobby | $0; usage caps, no paid overage |
| API (NestJS, Docker) | Render free web service | 512 MB; sleeps after 15 min idle, ~1 min to wake; 750 h/month |
| Database | TiDB Cloud Starter | MySQL-compatible; 5 GiB per database, first 5 free |
| Email | Brevo SMTP | SMTP on port 2525 (Render blocks 25/465/587) |
| Files | Cloudinary free plan | your existing account |
| Payments | Stripe and Paystack test mode | test keys |

Free tiers change: confirm the limits when you sign up.

## 1. Database: TiDB Cloud Starter

1. Create a Starter instance in **AWS Frankfurt (eu-central-1)**. `render.yaml` and `web/vercel.json`
   pin the API and the web functions to Frankfurt too: every page makes several database round
   trips, and across the Atlantic each one costs ~150 ms. If you pick another region, change all three.
2. Create a database named `landfall`.
3. From **Connect**, copy the host, port (4000) and user (it has a prefix, like `abc123.root`), and set a password.

The API connects with TLS (`DB_SSL=true`) and creates the tables itself on first start.

## 2. Email: Brevo

1. Add and verify a sender address.
2. Under **SMTP & API**, copy the SMTP login and create an SMTP key (the password).

## 3. API: Render

1. Push this repository to GitHub.
2. In Render: **New → Blueprint**, pick the repository. It reads `render.yaml`.
3. Fill in every value it asks for. Leave `FRONTEND_URL` as a placeholder until step 4.
4. Wait for **Live**, then open `https://<service>.onrender.com/api/v1/health`.
5. Load reference data once, from your machine against the TiDB database:

   ```bash
   cd api
   DB_SSL=true DB_HOST=... DB_PORT=4000 DB_NAME=landfall DB_USERNAME=... DB_PASSWORD=... npm run seed
   ```

   `npm run seed:demo` adds the fictional schools, programs and articles. It refuses to run with
   `NODE_ENV=production`, so run it from your machine without that variable, only on a demo database.

## 4. Web: Vercel

1. **Add New → Project**, import the repository, set **Root Directory** to `web`.
2. Environment variables:
   - `API_URL` = `https://<service>.onrender.com/api/v1`
   - `NEXT_PUBLIC_SITE_URL` = the Vercel URL, e.g. `https://landfall.vercel.app`
   - `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` = your Stripe test publishable key
3. Deploy. Then set `FRONTEND_URL` on Render to the Vercel URL; Render redeploys.

## 5. First admin

Call `POST https://<service>.onrender.com/api/v1/auth/register` once. While no `SUPER_ADMIN`
exists, that account becomes the super admin.

## Living with the free tier

- The first visit after 15 idle minutes waits for the API to wake. Pages render after 10 s
  without their data, then fill in on reload. A free uptime monitor that calls
  `/api/v1/health` every 10 minutes keeps it awake; one always-on service fits in 750 h/month.
- Render may restart a free service at any time and has no persistent disk: files live in
  Cloudinary and data in TiDB, so nothing is lost.
