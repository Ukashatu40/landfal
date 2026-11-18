'use client';

import { useApiQuery } from '@/lib/api/hooks';
import type { Country, DegreeType, FieldOfStudy } from '@/lib/api/types';

const LONG = 3_600_000;

/** Reference data used by staff forms. Rarely changes, so it is cached for an hour. */
export function useLookups() {
  const countries = useApiQuery<Country[]>(['lookup'], '/scholarships/countries', undefined, { staleTime: LONG });
  const degrees = useApiQuery<DegreeType[]>(['lookup'], '/scholarships/degree-types', undefined, { staleTime: LONG });
  const fields = useApiQuery<FieldOfStudy[]>(['lookup'], '/scholarships/fields-of-study', undefined, { staleTime: LONG });
  return {
    countries: countries.data?.data ?? [],
    degrees: degrees.data?.data ?? [],
    fields: fields.data?.data ?? [],
  };
}
