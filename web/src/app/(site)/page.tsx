import Link from 'next/link';
import { DestinationChart } from '@/components/brand/chart';
import { Select } from '@/components/ui/field';
import { JournalList, PassagePlan, ProgramTable, ScholarshipTable, SectionHead } from '@/components/site/home-sections';
import { brand } from '@/config/brand';
import { publicGet } from '@/lib/api/server';
import type { Country, Post, Program, Scholarship } from '@/lib/api/types';

interface Destination {
  id: number;
  name: string;
  code: string;
  programCount: number;
}

// Render per request: at build time (e.g. in a Docker build) the API is not reachable, and
// a prerendered page would ship with empty lists. Data is still cached for 60s by publicGet.
export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [countries, scholarships, programs, posts, destinations] = await Promise.all([
    publicGet<Country[]>('/scholarships/countries', undefined, 3600),
    publicGet<Scholarship[]>('/scholarships', { status: 'open', limit: 5 }),
    publicGet<Program[]>('/programs', { limit: 5 }),
    publicGet<Post[]>('/posts', { limit: 3 }),
    publicGet<Destination[]>('/programs/destinations', undefined, 300),
  ]);
  const now = new Date();
  const chartDestinations = (destinations?.data ?? []).map((d) => ({
    name: d.name,
    programCount: d.programCount,
    href: `/programs?countryId=${d.id}`,
  }));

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

        <DestinationChart destinations={chartDestinations} />
      </section>

      {scholarships && scholarships.data.length > 0 && (
        <section aria-label="Scholarships open now" className="mx-auto mt-24 max-w-6xl px-4 sm:px-6">
          <SectionHead title="Scholarships open now" href="/scholarships" linkLabel="See all scholarships" />
          <ScholarshipTable scholarships={scholarships.data} now={now} />
        </section>
      )}

      {programs && programs.data.length > 0 && (
        <section aria-label="Programs to start with" className="mx-auto mt-20 max-w-6xl px-4 sm:px-6">
          <SectionHead title="Programs to start with" href="/programs" linkLabel="Search all programs" />
          <ProgramTable programs={programs.data} />
        </section>
      )}

      {posts && posts.data.length > 0 && (
        <section aria-label="From the journal" className="mx-auto mt-20 max-w-6xl px-4 sm:px-6">
          <SectionHead title="From the journal" href="/journal" linkLabel="All articles" />
          <JournalList posts={posts.data} />
        </section>
      )}

      <PassagePlan />
    </>
  );
}
