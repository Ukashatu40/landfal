import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { formatDate, formatMajor, titleCase } from '@/lib/format';
import type { Post, Program, Scholarship } from '@/lib/api/types';

export function ProgramRow({ program }: { program: Program }) {
  const place = [program.school?.city, program.school?.country?.name].filter(Boolean).join(', ');
  return (
    <li>
      <Link
        href={`/programs/${program.id}`}
        className="grid gap-1 px-5 py-4 transition-colors hover:bg-water/40 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-6"
      >
        <div className="min-w-0">
          <p className="font-display text-lg font-semibold">{program.courseName}</p>
          <p className="text-sm text-muted">
            {program.school?.name}
            {place && ` · ${place}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          {program.degreeType && <Badge>{program.degreeType.name}</Badge>}
          {program.duration && <Badge>{program.duration}</Badge>}
          {program.tuitionFee != null && (
            <span className="tnum text-sm font-medium">{formatMajor(program.tuitionFee, program.currency)}</span>
          )}
        </div>
      </Link>
    </li>
  );
}

export function ScholarshipRow({ scholarship }: { scholarship: Scholarship }) {
  const hosts = scholarship.hostCountries?.map((c) => c.name).join(', ');
  return (
    <li>
      <Link
        href={`/scholarships/${scholarship.slug}`}
        className="grid gap-1 px-5 py-4 transition-colors hover:bg-water/40 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-6"
      >
        <div className="min-w-0">
          <p className="font-display text-lg font-semibold">{scholarship.title}</p>
          <p className="text-sm text-muted">{hosts || 'Open to many destinations'}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <Badge tone={scholarship.fundingType === 'full' ? 'ok' : 'neutral'}>
            {scholarship.fundingType === 'unknown' ? 'Funding varies' : `${titleCase(scholarship.fundingType)} funding`}
          </Badge>
          {scholarship.deadline && (
            <span className="tnum text-sm text-muted">Closes {formatDate(scholarship.deadline)}</span>
          )}
        </div>
      </Link>
    </li>
  );
}

export function PostRow({ post }: { post: Post }) {
  return (
    <li>
      <Link href={`/journal/${post.slug}`} className="block px-5 py-4 transition-colors hover:bg-water/40">
        <p className="font-display text-lg font-semibold">{post.title}</p>
        <p className="mt-0.5 text-sm text-muted">
          {formatDate(post.published_at ?? post.created_at)}
          {post.read_time_minutes ? ` · ${post.read_time_minutes} min read` : ''}
        </p>
      </Link>
    </li>
  );
}

export function RowList({ children }: { children: React.ReactNode }) {
  return <ul className="divide-y divide-line/70 overflow-hidden rounded-panel border border-line bg-white">{children}</ul>;
}
