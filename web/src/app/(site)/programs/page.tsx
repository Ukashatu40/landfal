import type { Metadata } from 'next';
import { EmptyState } from '@/components/ui/feedback';
import { Input, Select } from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import { PageIntro, Pager } from '@/components/site/pager';
import { ProgramRow, RowList } from '@/components/site/rows';
import { publicGet } from '@/lib/api/server';
import type { Country, DegreeType, Program } from '@/lib/api/types';

export const metadata: Metadata = {
  title: 'Programs',
  description: 'Search degree programs by subject, country, degree level, intake and tuition.',
};

type Params = { search?: string; countryId?: string; degreeTypeId?: string; intake?: string; maxTuition?: string; page?: string };

const INTAKES = ['January', 'February', 'March', 'May', 'June', 'September', 'October'];

export default async function ProgramsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const [countries, degrees, result] = await Promise.all([
    publicGet<Country[]>('/scholarships/countries', undefined, 3600),
    publicGet<DegreeType[]>('/scholarships/degree-types', undefined, 3600),
    publicGet<Program[]>('/programs', { ...sp, limit: 10 }, 30),
  ]);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
      <PageIntro title="Programs">Compare degree programs worldwide. Every result links to deadlines, tuition and how to apply.</PageIntro>

      <form method="get" className="mb-8 grid gap-3 rounded-panel border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-6">
        <div className="lg:col-span-2">
          <label htmlFor="search" className="mb-1 block text-sm font-medium">Subject</label>
          <Input id="search" name="search" defaultValue={sp.search} placeholder="Data science, nursing…" />
        </div>
        <div>
          <label htmlFor="countryId" className="mb-1 block text-sm font-medium">Country</label>
          <Select id="countryId" name="countryId" defaultValue={sp.countryId ?? ''}>
            <option value="">Any</option>
            {countries?.data.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>
        </div>
        <div>
          <label htmlFor="degreeTypeId" className="mb-1 block text-sm font-medium">Degree</label>
          <Select id="degreeTypeId" name="degreeTypeId" defaultValue={sp.degreeTypeId ?? ''}>
            <option value="">Any</option>
            {degrees?.data.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </Select>
        </div>
        <div>
          <label htmlFor="intake" className="mb-1 block text-sm font-medium">Intake</label>
          <Select id="intake" name="intake" defaultValue={sp.intake ?? ''}>
            <option value="">Any</option>
            {INTAKES.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </Select>
        </div>
        <div className="flex items-end">
          <Button type="submit" className="w-full">Search</Button>
        </div>
      </form>

      {!result ? (
        <EmptyState title="Programs are temporarily unavailable">We could not reach the catalogue. Please try again in a moment.</EmptyState>
      ) : result.data.length === 0 ? (
        <EmptyState title="No programs match those filters">Try removing a filter or searching a broader subject.</EmptyState>
      ) : (
        <>
          <RowList>
            {result.data.map((p) => (
              <ProgramRow key={p.id} program={p} />
            ))}
          </RowList>
          <Pager meta={result.meta} basePath="/programs" params={{ ...sp, page: undefined }} />
        </>
      )}
    </div>
  );
}
