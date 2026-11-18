import Link from 'next/link';
import { RouteChart } from '@/components/brand/chart';
import { LinkButton } from '@/components/ui/button';
import { Select } from '@/components/ui/field';
import { PostRow, ProgramRow, RowList, ScholarshipRow } from '@/components/site/rows';
import { brand } from '@/config/brand';
import { publicGet } from '@/lib/api/server';
import type { Country, Post, Program, Scholarship } from '@/lib/api/types';

const STEPS = [
  {
    title: 'Make your profile',
    body: 'Tell us where you studied and what you want to study next. Applications unlock once it is complete.',
  },
  {
    title: 'Choose programs and scholarships',
    body: 'Filter by country, degree, intake and tuition, then see which scholarships you qualify for.',
  },
  {
    title: 'Apply with your documents',
    body: 'Upload each document once. Staff review them and tell you exactly what to fix.',
  },
  {
    title: 'Pay and follow the decision',
    body: 'Pay the application fee by card or bank transfer, then watch each application move from review to decision.',
  },
];

const ASSURANCES = [
  {
    title: 'Your documents stay private',
    body: 'Passports and transcripts are stored privately. Only you and the staff reviewing your application can open them, through links that expire after five minutes.',
  },
  {
    title: 'Card details never touch us',
    body: 'Cards are handled by Paystack (NGN) and Stripe (USD, GBP, EUR, CAD, AUD). Paying by bank transfer? Upload your proof and finance confirms it.',
  },
  {
    title: 'Verified before money moves',
    body: 'You confirm your email before applying or paying, so receipts and decisions always reach the right person.',
  },
];

// Render per request: at build time (e.g. in a Docker build) the API is not reachable, and
// a prerendered page would ship with empty lists. Data is still cached for 60s by publicGet.
export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [countries, scholarships, programs, posts] = await Promise.all([
    publicGet<Country[]>('/scholarships/countries', undefined, 3600),
    publicGet<Scholarship[]>('/scholarships', { status: 'open', limit: 5 }),
    publicGet<Program[]>('/programs', { limit: 5 }),
    publicGet<Post[]>('/posts', { limit: 3 }),
  ]);

  return (
    <>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-4 pt-10 sm:px-6 lg:grid-cols-[1fr_1.15fr] lg:pt-16">
        <div>
          <h1 className="text-[2.6rem] font-extrabold leading-[1.02] sm:text-6xl">{brand.tagline}</h1>
          <p className="mt-5 max-w-md text-lg text-muted">
            Search programs and scholarships worldwide, apply with your documents in one place, and see exactly where
            every application stands.
          </p>

          <form action="/programs" className="mt-8 max-w-lg" role="search" aria-label="Search programs">
            <div className="grid gap-2 rounded-panel border border-line bg-white p-2 sm:grid-cols-[1fr_auto]">
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="sr-only" htmlFor="q">
                  Subject or program
                </label>
                <input
                  id="q"
                  name="search"
                  placeholder="Subject or program"
                  className="h-11 rounded-field bg-mist px-3 text-sm placeholder:text-muted/70"
                />
                <label className="sr-only" htmlFor="c">
                  Country
                </label>
                <Select id="c" name="countryId" defaultValue="" className="h-11 border-0 bg-mist">
                  <option value="">Any country</option>
                  {countries?.data.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>
              <button className="h-11 rounded-field bg-abyss px-5 text-sm font-medium text-white hover:bg-abyss-2">
                Search programs
              </button>
            </div>
          </form>
          <p className="mt-4 text-sm text-muted">
            Prefer funding first?{' '}
            <Link href="/scholarships" className="font-medium text-shoal-dark underline underline-offset-2">
              Browse open scholarships
            </Link>
          </p>
        </div>

        <div className="overflow-hidden rounded-panel border border-line">
          <RouteChart className="block aspect-[880/600] w-full" />
        </div>
      </section>

      <section className="mx-auto mt-24 grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <h2 className="text-3xl font-bold sm:text-4xl">From first search to final decision</h2>
          <p className="mt-3 max-w-sm text-muted">One route, four stops. You always know which one you are on.</p>
        </div>
        <ol className="relative space-y-8 border-l-2 border-line pl-8">
          {STEPS.map((s, i) => (
            <li key={s.title} className="relative">
              <span
                aria-hidden
                className={`absolute -left-[2.6rem] top-1 size-4 rounded-full border-2 ${
                  i === STEPS.length - 1 ? 'border-magenta bg-magenta' : 'border-abyss bg-mist'
                }`}
              />
              <h3 className="text-xl font-semibold">{s.title}</h3>
              <p className="mt-1 max-w-md text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {scholarships && scholarships.data.length > 0 && (
        <section className="mx-auto mt-24 max-w-6xl px-4 sm:px-6">
          <div className="mb-5 flex items-end justify-between gap-4">
            <h2 className="text-3xl font-bold">Scholarships open now</h2>
            <Link href="/scholarships" className="text-sm font-medium text-shoal-dark underline underline-offset-2">
              See all scholarships
            </Link>
          </div>
          <RowList>
            {scholarships.data.map((s) => (
              <ScholarshipRow key={s.id} scholarship={s} />
            ))}
          </RowList>
        </section>
      )}

      {programs && programs.data.length > 0 && (
        <section className="mx-auto mt-20 max-w-6xl px-4 sm:px-6">
          <div className="mb-5 flex items-end justify-between gap-4">
            <h2 className="text-3xl font-bold">Programs to start with</h2>
            <Link href="/programs" className="text-sm font-medium text-shoal-dark underline underline-offset-2">
              Search all programs
            </Link>
          </div>
          <RowList>
            {programs.data.map((p) => (
              <ProgramRow key={p.id} program={p} />
            ))}
          </RowList>
        </section>
      )}

      <section className="mx-auto mt-24 max-w-6xl px-4 sm:px-6">
        <h2 className="max-w-xl text-3xl font-bold sm:text-4xl">What happens to your files and your money</h2>
        <div className="mt-8 grid gap-x-10 gap-y-8 md:grid-cols-3">
          {ASSURANCES.map((a) => (
            <div key={a.title} className="border-t-2 border-abyss pt-4">
              <h3 className="text-lg font-semibold">{a.title}</h3>
              <p className="mt-2 text-muted">{a.body}</p>
            </div>
          ))}
        </div>
      </section>

      {posts && posts.data.length > 0 && (
        <section className="mx-auto mt-24 max-w-6xl px-4 sm:px-6">
          <div className="mb-5 flex items-end justify-between gap-4">
            <h2 className="text-3xl font-bold">From the journal</h2>
            <Link href="/journal" className="text-sm font-medium text-shoal-dark underline underline-offset-2">
              All articles
            </Link>
          </div>
          <RowList>
            {posts.data.map((p) => (
              <PostRow key={p.id} post={p} />
            ))}
          </RowList>
        </section>
      )}

      <section className="mx-auto mt-24 max-w-6xl px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-6 rounded-panel bg-abyss px-8 py-10 text-white">
          <div>
            <h2 className="text-3xl font-bold">Ready to plot your route?</h2>
            <p className="mt-2 max-w-md text-white/75">Create a free account, complete your profile, and start your first application.</p>
          </div>
          <LinkButton href="/signup" variant="accent" size="lg">
            Create your account
          </LinkButton>
        </div>
      </section>
    </>
  );
}
