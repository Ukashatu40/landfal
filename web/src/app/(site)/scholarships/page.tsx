import type { Metadata } from 'next';
import { EmptyState } from '@/components/ui/feedback';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/field';
import { PageIntro, Pager } from '@/components/site/pager';
import { RowList, ScholarshipRow } from '@/components/site/rows';
import { publicGet } from '@/lib/api/server';
import type { Country, DegreeType, FieldOfStudy, Scholarship } from '@/lib/api/types';

export const metadata: Metadata = {
  title: 'Scholarships',
  description: 'Find scholarships by destination, degree, field of study and deadline.',
};

type Params = {
  search?: string;
  hostCountryId?: string;
  eligibleCountryId?: string;
  degreeTypeId?: string;
  fieldOfStudyId?: string;
  fundingType?: string;
  status?: string;
  page?: string;
};

export default async function ScholarshipsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const [countries, degrees, fields, result] = await Promise.all([
    publicGet<Country[]>('/scholarships/countries', undefined, 3600),
    publicGet<DegreeType[]>('/scholarships/degree-types', undefined, 3600),
    publicGet<FieldOfStudy[]>('/scholarships/fields-of-study', undefined, 3600),
    publicGet<Scholarship[]>('/scholarships', { ...sp, limit: 10 }, 30),
  ]);

  const opts = (list?: { id: number; name: string }[]) =>
    list?.map((o) => (
      <option key={o.id} value={o.id}>
        {o.name}
      </option>
    ));

  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
      <PageIntro title="Scholarships">Funding for study abroad, filtered by where you want to go and where you are from.</PageIntro>

      <form method="get" className="mb-8 grid gap-3 rounded-panel border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="lg:col-span-2">
          <label htmlFor="search" className="mb-1 block text-sm font-medium">Keyword</label>
          <Input id="search" name="search" defaultValue={sp.search} placeholder="Name or topic" />
        </div>
        <div>
          <label htmlFor="hostCountryId" className="mb-1 block text-sm font-medium">Study in</label>
          <Select id="hostCountryId" name="hostCountryId" defaultValue={sp.hostCountryId ?? ''}>
            <option value="">Anywhere</option>
            {opts(countries?.data)}
          </Select>
        </div>
        <div>
          <label htmlFor="eligibleCountryId" className="mb-1 block text-sm font-medium">I am from</label>
          <Select id="eligibleCountryId" name="eligibleCountryId" defaultValue={sp.eligibleCountryId ?? ''}>
            <option value="">Anywhere</option>
            {opts(countries?.data)}
          </Select>
        </div>
        <div>
          <label htmlFor="degreeTypeId" className="mb-1 block text-sm font-medium">Degree</label>
          <Select id="degreeTypeId" name="degreeTypeId" defaultValue={sp.degreeTypeId ?? ''}>
            <option value="">Any</option>
            {opts(degrees?.data)}
          </Select>
        </div>
        <div>
          <label htmlFor="fieldOfStudyId" className="mb-1 block text-sm font-medium">Field</label>
          <Select id="fieldOfStudyId" name="fieldOfStudyId" defaultValue={sp.fieldOfStudyId ?? ''}>
            <option value="">Any</option>
            {opts(fields?.data)}
          </Select>
        </div>
        <div>
          <label htmlFor="fundingType" className="mb-1 block text-sm font-medium">Funding</label>
          <Select id="fundingType" name="fundingType" defaultValue={sp.fundingType ?? ''}>
            <option value="">Any</option>
            <option value="full">Full</option>
            <option value="partial">Partial</option>
          </Select>
        </div>
        <div className="flex items-end"><Button type="submit" className="w-full">Search</Button></div>
      </form>

      {!result ? (
        <EmptyState title="Scholarships are temporarily unavailable">Please try again in a moment.</EmptyState>
      ) : result.data.length === 0 ? (
        <EmptyState title="No scholarships match those filters">Try widening the destination or removing a filter.</EmptyState>
      ) : (
        <>
          <RowList>
            {result.data.map((s) => <ScholarshipRow key={s.id} scholarship={s} />)}
          </RowList>
          <Pager meta={result.meta} basePath="/scholarships" params={{ ...sp, page: undefined }} />
        </>
      )}
    </div>
  );
}
