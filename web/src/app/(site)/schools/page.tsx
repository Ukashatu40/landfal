import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/feedback';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/field';
import { PageIntro, Pager } from '@/components/site/pager';
import { RowList } from '@/components/site/rows';
import { publicGet } from '@/lib/api/server';
import type { Country, School } from '@/lib/api/types';

export const metadata: Metadata = { title: 'Schools', description: 'Universities and colleges you can apply to.' };

type Params = { search?: string; countryId?: string; page?: string };

export default async function SchoolsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const [countries, result] = await Promise.all([
    publicGet<Country[]>('/scholarships/countries', undefined, 3600),
    publicGet<School[]>('/schools', { ...sp, limit: 12 }, 60),
  ]);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
      <PageIntro title="Schools">Universities and colleges with programs you can apply to through Landfall.</PageIntro>
      <form method="get" className="mb-8 grid gap-3 rounded-panel border border-line bg-white p-4 sm:grid-cols-[1fr_14rem_auto]">
        <div>
          <label htmlFor="search" className="mb-1 block text-sm font-medium">School name</label>
          <Input id="search" name="search" defaultValue={sp.search} placeholder="Search schools" />
        </div>
        <div>
          <label htmlFor="countryId" className="mb-1 block text-sm font-medium">Country</label>
          <Select id="countryId" name="countryId" defaultValue={sp.countryId ?? ''}>
            <option value="">Any</option>
            {countries?.data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </div>
        <div className="flex items-end"><Button type="submit" className="w-full">Search</Button></div>
      </form>

      {!result ? (
        <EmptyState title="Schools are temporarily unavailable">Please try again in a moment.</EmptyState>
      ) : result.data.length === 0 ? (
        <EmptyState title="No schools found">Try a different name or country.</EmptyState>
      ) : (
        <>
          <RowList>
            {result.data.map((s) => (
              <li key={s.id}>
                <Link href={`/schools/${s.slug ?? s.id}`} className="grid gap-1 px-5 py-4 hover:bg-water/40 sm:grid-cols-[1fr_auto] sm:items-center">
                  <div>
                    <p className="font-display text-lg font-semibold">{s.name}</p>
                    <p className="text-sm text-muted">{[s.city, s.country?.name].filter(Boolean).join(', ')}</p>
                  </div>
                  {s.partnerStatus === 'partner' && <Badge tone="live">Partner school</Badge>}
                </Link>
              </li>
            ))}
          </RowList>
          <Pager meta={result.meta} basePath="/schools" params={{ ...sp, page: undefined }} />
        </>
      )}
    </div>
  );
}
