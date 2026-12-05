import Link from 'next/link';
import { differenceInCalendarDays } from 'date-fns';
import { LinkButton } from '@/components/ui/button';
import { formatDate, formatMajor, titleCase } from '@/lib/format';
import type { Post, Program, Scholarship } from '@/lib/api/types';

/* Homepage-only sections. The listing pages keep the shared rows in rows.tsx. */

export function SectionHead({ title, href, linkLabel }: { title: string; href: string; linkLabel: string }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b-2 border-abyss pb-3">
      <h2 className="text-3xl font-bold">{title}</h2>
      <Link href={href} className="text-sm font-medium text-shoal-dark underline underline-offset-2">
        {linkLabel}
      </Link>
    </div>
  );
}

const fundingLabel = (s: Scholarship) =>
  s.fundingType === 'unknown' ? 'Varies' : titleCase(s.fundingType);

/** Soonest deadline first; rolling deadlines last. */
export function ScholarshipTable({ scholarships, now }: { scholarships: Scholarship[]; now: Date }) {
  const rows = [...scholarships].sort((a, b) => {
    if (!a.deadline) return 1;
    if (!b.deadline) return -1;
    return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
  });

  return (
    <div>
      <div aria-hidden className="hidden grid-cols-[7.5rem_1fr_8rem] gap-6 pt-3 text-sm text-muted sm:grid">
        <span>Closes</span>
        <span>Scholarship</span>
        <span>Funding</span>
      </div>
      <ul className="divide-y divide-line">
        {rows.map((s) => {
          const days = s.deadline ? differenceInCalendarDays(new Date(s.deadline), now) : null;
          const soon = days !== null && days >= 0 && days <= 14;
          const hosts = s.hostCountries?.map((c) => c.name).join(', ');
          return (
            <li key={s.id}>
              <Link
                href={`/scholarships/${s.slug}`}
                className="group grid grid-cols-[5.5rem_1fr] gap-x-4 gap-y-1 py-4 sm:grid-cols-[7.5rem_1fr_8rem] sm:items-baseline sm:gap-x-6"
              >
                <span className="row-span-2 sm:row-span-1">
                  {s.deadline ? (
                    <>
                      <span className="sr-only">Closes </span>
                      <span className="tnum block font-display text-xl font-bold leading-tight">
                        {formatDate(s.deadline, 'd MMM')}
                      </span>
                      <span className="tnum block text-sm text-muted">
                        {formatDate(s.deadline, 'yyyy')}
                        {soon && <span className="font-medium text-warn">, {days === 0 ? 'today' : `${days} days left`}</span>}
                      </span>
                    </>
                  ) : (
                    <span className="block font-display text-xl font-bold leading-tight">Rolling</span>
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block font-display text-lg font-semibold leading-snug group-hover:underline">
                    {s.title}
                  </span>
                  <span className="block text-sm text-muted">{hosts || 'Open to many destinations'}</span>
                </span>
                <span className="text-sm sm:text-base">
                  <span className="sr-only">Funding: </span>
                  {fundingLabel(s)}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function ProgramTable({ programs }: { programs: Program[] }) {
  return (
    <div>
      <div aria-hidden className="hidden grid-cols-[1.3fr_1.2fr_9rem_8rem] gap-6 pt-3 text-sm text-muted md:grid">
        <span>Program</span>
        <span>School</span>
        <span>Degree</span>
        <span className="text-right">Tuition</span>
      </div>
      <ul className="divide-y divide-line">
        {programs.map((p) => {
          const place = [p.school?.city, p.school?.country?.name].filter(Boolean).join(', ');
          return (
            <li key={p.id}>
              <Link
                href={`/programs/${p.id}`}
                className="group grid gap-x-6 gap-y-1 py-4 md:grid-cols-[1.3fr_1.2fr_9rem_8rem] md:items-baseline"
              >
                <span className="font-display text-lg font-semibold leading-snug group-hover:underline">
                  {p.courseName}
                </span>
                <span className="min-w-0 text-sm text-muted md:text-base md:text-abyss">
                  {p.school?.name}
                  {place && <span className="block text-sm text-muted">{place}</span>}
                </span>
                <span className="text-sm md:text-base">
                  {p.degreeType?.name}
                  {p.duration && (
                    <>
                      {p.degreeType?.name && <span className="md:hidden">, </span>}
                      <span className="text-muted md:block md:text-sm">{p.duration}</span>
                    </>
                  )}
                </span>
                <span className="tnum text-sm font-medium md:text-right md:text-base">
                  {p.tuitionFee != null ? (
                    <>
                      <span className="sr-only">Tuition: </span>
                      {formatMajor(p.tuitionFee, p.currency)}
                    </>
                  ) : (
                    <span className="text-muted">Tuition on request</span>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function JournalList({ posts }: { posts: Post[] }) {
  return (
    <ul className="divide-y divide-line">
      {posts.map((p) => (
        <li key={p.id}>
          <Link
            href={`/journal/${p.slug}`}
            className="group grid gap-x-6 gap-y-0.5 py-4 sm:grid-cols-[1fr_8rem_6rem] sm:items-baseline"
          >
            <span className="font-display text-lg font-semibold leading-snug group-hover:underline">{p.title}</span>
            <span className="tnum text-sm text-muted">{formatDate(p.published_at ?? p.created_at)}</span>
            {p.read_time_minutes ? (
              <span className="tnum text-sm text-muted sm:text-right">{p.read_time_minutes} min read</span>
            ) : (
              <span />
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}

const STOPS = [
  {
    title: 'Make your profile',
    body: 'Tell us where you studied and what you want to study next. You confirm your email first, so decisions always reach you.',
  },
  {
    title: 'Choose programs and scholarships',
    body: 'Filter by country, degree, intake and tuition, then see which scholarships fit the program you picked.',
  },
  {
    title: 'Apply with your documents',
    body: 'Upload each document once. Only you and your reviewers can open them, through links that expire after five minutes.',
  },
  {
    title: 'Pay and follow the decision',
    body: 'Pay by card (Paystack for NGN, Stripe for USD, GBP, EUR, CAD and AUD) or bank transfer, then watch each application reach a decision.',
  },
];

/** The four steps drawn as one route, ending at sign-up. */
export function PassagePlan() {
  return (
    <section aria-labelledby="plan-h" className="mx-auto mt-24 max-w-6xl px-4 sm:px-6">
      <h2 id="plan-h" className="text-3xl font-bold sm:text-4xl">
        From first search to final decision
      </h2>
      <p className="mt-3 max-w-lg text-muted">One route, four stops. Your portal shows which one each application is on.</p>

      <ol className="relative mt-10 grid gap-8 border-l-2 border-line pl-8 lg:grid-cols-4 lg:gap-8 lg:border-l-0 lg:border-t-2 lg:pl-0 lg:pt-8">
        {STOPS.map((s, i) => (
          <li key={s.title} className="relative">
            <span
              aria-hidden
              className={`absolute -left-[2.6rem] top-1 size-4 rounded-full border-2 border-abyss lg:-top-[2.55rem] lg:left-0 ${
                i === 0 ? 'bg-abyss' : 'bg-mist'
              }`}
            />
            <p className="tnum text-sm text-muted">Stop {i + 1}</p>
            <h3 className="mt-1 text-xl font-semibold">{s.title}</h3>
            <p className="mt-2 text-muted">{s.body}</p>
          </li>
        ))}
      </ol>

      <div className="mt-12 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-line pt-8">
        <LinkButton href="/signup" size="lg">
          Create your account
        </LinkButton>
        <p className="text-sm text-muted">
          Free to create. Already have one?{' '}
          <Link href="/login" className="font-medium text-shoal-dark underline underline-offset-2">
            Sign in
          </Link>
        </p>
      </div>
    </section>
  );
}
