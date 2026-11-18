import type { MetadataRoute } from 'next';
import { publicGet } from '@/lib/api/server';
import type { Post, Program, School, Scholarship } from '@/lib/api/types';

// Built from live API data, so it must not be frozen at build time.
export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
  const [programs, scholarships, schools, posts] = await Promise.all([
    publicGet<Program[]>('/programs', { limit: 100 }, 3600),
    publicGet<Scholarship[]>('/scholarships', { limit: 100 }, 3600),
    publicGet<School[]>('/schools', { limit: 100 }, 3600),
    publicGet<Post[]>('/posts', { limit: 100 }, 3600),
  ]);

  const entry = (path: string) => ({ url: `${site}${path}`, changeFrequency: 'weekly' as const });
  return [
    ...['', '/programs', '/scholarships', '/schools', '/journal', '/terms', '/privacy'].map(entry),
    ...(programs?.data ?? []).map((p) => entry(`/programs/${p.id}`)),
    ...(scholarships?.data ?? []).map((s) => entry(`/scholarships/${s.slug}`)),
    ...(schools?.data ?? []).filter((s) => s.slug).map((s) => entry(`/schools/${s.slug}`)),
    ...(posts?.data ?? []).map((p) => entry(`/journal/${p.slug}`)),
  ];
}
