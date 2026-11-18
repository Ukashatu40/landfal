import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { LinkButton } from '@/components/ui/button';
import { DefinitionList, Panel } from '@/components/ui/page';
import { publicGet } from '@/lib/api/server';
import { formatDate, formatMajor } from '@/lib/format';
import type { Program } from '@/lib/api/types';

type Props = { params: Promise<{ id: string }> };

async function load(id: string) {
  if (!/^\d+$/.test(id)) return null;
  return (await publicGet<Program>(`/programs/${id}`))?.data ?? null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).id);
  return p ? { title: `${p.courseName} at ${p.school?.name}`, description: `${p.degreeType?.name ?? ''} ${p.courseName} at ${p.school?.name}.` } : {};
}

export default async function ProgramPage({ params }: Props) {
  const program = await load((await params).id);
  if (!program) notFound();

  const school = program.school;
  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
      <p className="text-sm text-muted">
        <Link href="/programs" className="underline underline-offset-2">Programs</Link>
      </p>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-6">
        <div className="max-w-2xl">
          <h1 className="text-4xl font-extrabold sm:text-5xl">{program.courseName}</h1>
          <p className="mt-3 text-lg text-muted">
            {school && (
              <Link href={`/schools/${school.slug ?? school.id}`} className="font-medium text-abyss underline underline-offset-2">
                {school.name}
              </Link>
            )}
            {school?.country && ` · ${[school.city, school.country.name].filter(Boolean).join(', ')}`}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {program.degreeType && <Badge tone="info">{program.degreeType.name}</Badge>}
            {program.duration && <Badge>{program.duration}</Badge>}
          </div>
        </div>
        <LinkButton href={`/portal/applications/new?programId=${program.id}`} size="lg">
          Apply to this program
        </LinkButton>
      </div>

      <Panel className="mt-10 max-w-3xl">
        <DefinitionList
          items={[
            { label: 'Tuition', value: program.tuitionFee != null ? `${formatMajor(program.tuitionFee, program.currency)} per program` : null },
            { label: 'Intakes', value: program.intakePeriods?.join(', ') },
            { label: 'Application deadline', value: program.applicationDeadline ? formatDate(program.applicationDeadline) : null },
            { label: 'Language requirements', value: program.languageRequirements },
            { label: 'Payment plans', value: program.paymentPlanOptions?.join(', ') },
          ]}
        />
      </Panel>
    </div>
  );
}
