import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { LinkButton } from '@/components/ui/button';
import { DefinitionList, Panel } from '@/components/ui/page';
import { publicGet } from '@/lib/api/server';
import { formatDate, formatMajor, titleCase } from '@/lib/format';
import type { Scholarship } from '@/lib/api/types';

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  return (await publicGet<Scholarship>(`/scholarships/${encodeURIComponent(slug)}`))?.data ?? null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = await load((await params).slug);
  return s ? { title: s.title, description: s.description?.slice(0, 160) } : {};
}

const names = (list?: { name: string }[]) => list?.map((x) => x.name).join(', ');

export default async function ScholarshipPage({ params }: Props) {
  const s = await load((await params).slug);
  if (!s) notFound();

  const open = s.status === 'open';
  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
      <p className="text-sm text-muted"><Link href="/scholarships" className="underline underline-offset-2">Scholarships</Link></p>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-6">
        <div className="max-w-2xl">
          <h1 className="text-4xl font-extrabold sm:text-5xl">{s.title}</h1>
          <div className="mt-4 flex flex-wrap gap-2">
            <StatusBadge status={s.status} />
            <Badge tone={s.fundingType === 'full' ? 'ok' : 'neutral'}>
              {s.fundingType === 'unknown' ? 'Funding varies' : `${titleCase(s.fundingType)} funding`}
            </Badge>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {open && (
            <LinkButton href={`/portal/applications/new?scholarshipId=${s.id}`} size="lg">
              Apply with this scholarship
            </LinkButton>
          )}
          {s.applicationUrl && (
            <a
              href={s.applicationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-12 items-center rounded-field border border-line bg-white px-6 text-base font-medium hover:bg-water"
            >
              Official page
            </a>
          )}
        </div>
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-8">
          {s.description && (
            <section>
              <h2 className="text-2xl font-bold">About</h2>
              <p className="mt-3 whitespace-pre-line text-lg leading-relaxed">{s.description}</p>
            </section>
          )}
          {s.eligibility && (
            <section>
              <h2 className="text-2xl font-bold">Who can apply</h2>
              <p className="mt-3 whitespace-pre-line text-lg leading-relaxed">{s.eligibility}</p>
            </section>
          )}
        </div>
        <Panel className="self-start">
          <DefinitionList
            items={[
              { label: 'Deadline', value: s.deadline ? formatDate(s.deadline) : 'Rolling' },
              { label: 'Value', value: s.amount != null ? formatMajor(s.amount, s.currency) : null },
              { label: 'Covers', value: s.coverage?.map(titleCase).join(', ') },
              { label: 'Study in', value: names(s.hostCountries) },
              { label: 'Open to citizens of', value: names(s.eligibleCountries) },
              { label: 'Degrees', value: names(s.degreeTypes) },
              { label: 'Fields', value: names(s.fieldsOfStudy) },
            ]}
          />
        </Panel>
      </div>
    </div>
  );
}
