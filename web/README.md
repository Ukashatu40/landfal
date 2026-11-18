# Landfall Web

Next.js (App Router) front end: the public site, the student portal (`/portal`) and the staff
admin console (`/admin`). TypeScript, Tailwind CSS 4, TanStack Query, React Hook Form + Zod.

```bash
cp .env.example .env.local
npm install
npm run dev        # http://localhost:3000  (needs the API on API_URL)
npm run build && npm start
npm run lint && npm run typecheck
```

## How it talks to the API

The browser never sees a token and never calls the API directly.

* **Sign in/up** go through `app/api/auth/*`, which store the access and refresh tokens in
  `httpOnly`, `SameSite=Lax` (and `Secure` in production) cookies.
* **Every other call** goes through `app/api/proxy/[...path]`, which attaches the access token,
  silently refreshes it once on a 401, and requires an `x-landfall-csrf` header on writes.
* `src/proxy.ts` is only an optimistic gate (redirects signed-out visitors to `/login`). The API
  authorizes every request; nothing here is a security boundary.
* Public pages (programs, scholarships, schools, journal) are server-rendered straight from the
  public API with a 60 s cache.

## Layout

```
src/app/(site)/      public site          src/components/ui/     design-system primitives
src/app/(auth)/      sign in / up / reset  src/components/app/    shell, pickers, dialogs
src/app/(portal)/    student portal        src/lib/api/           typed client, hooks, errors
src/app/(admin)/     admin console         src/config/brand.ts    name, tagline, support email
```

Design tokens (the nautical-chart palette, fonts) live in `src/app/globals.css`. Magenta is the single
"live" marker per screen: where you are on a route, or the one thing that needs attention.

## Configuration

| Variable | Used by | Notes |
| --- | --- | --- |
| `API_URL` | server | API base URL, e.g. `http://api:8002/api/v1` in Docker |
| `NEXT_PUBLIC_SITE_URL` | build | canonical site URL (metadata, sitemap) |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | build | enables card payments in non-NGN currencies |

`NEXT_PUBLIC_*` values are inlined at build time, so rebuild after changing them.
