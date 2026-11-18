import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/feedback';
import { ProgramRow, RowList } from '@/components/site/rows';
import { publicGet } from '@/lib/api/server';
import type { Program, School } from '@/lib/api/types';

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  const school = (await publicGet<School>(`/schools/${encodeURIComponent(slug)}`))?.data;
  if (!school) return null;
  const programs = (await publicGet<Program[]>(`/schools/${school.id}/programs`))?.data ?? [];
  return { school, programs };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await load((await params).slug);
  return data ? { title: data.school.name, description: data.school.description?.slice(0, 160) } : {};
}

export default async function SchoolPage({ params }: Props) {
  const data = await load((await params).slug);
  if (!data) notFound();
  const { school, programs } = data;

  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
      <p className="text-sm text-muted"><Link href="/schools" className="underline underline-offset-2">Schools</Link></p>
      <div className="mt-3 max-w-2xl">
        <h1 className="text-4xl font-extrabold sm:text-5xl">{school.name}</h1>
        <p className="mt-3 text-lg text-muted">{[school.city, school.country?.name].filter(Boolean).join(', ')}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {school.partnerStatus === 'partner' && <Badge tone="live">Partner school</Badge>}
          {school.ranking && <Badge>Ranked {school.ranking}</Badge>}
        </div>
        {school.description && <p className="mt-6 whitespace-pre-line text-lg leading-relaxed">{school.description}</p>}
        {school.websiteUrl && (
          <p className="mt-4">
            <a href={school.websiteUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-shoal-dark underline underline-offset-2">
              Visit school website
            </a>
          </p>
        )}
      </div>

      <h2 className="mb-4 mt-12 text-2xl font-bold">Programs at {school.name}</h2>
      {programs.length === 0 ? (
        <EmptyState title="No programs listed yet">Check back soon.</EmptyState>
      ) : (
        <RowList>
          {programs.map((p) => (
            <ProgramRow key={p.id} program={{ ...p, school }} />
          ))}
        </RowList>
      )}
    </div>
  );
}
