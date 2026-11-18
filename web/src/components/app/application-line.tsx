import Link from 'next/link';
import { StatusBadge } from '@/components/ui/badge';
import { formatDate } from '@/lib/format';
import type { Application } from '@/lib/api/types';

export function applicationTitle(a: Application) {
  return a.program?.courseName ?? `Application #${a.id}`;
}

export function ApplicationLine({ application: a, href }: { application: Application; href: string }) {
  return (
    <li>
      <Link href={href} className="grid gap-1 px-5 py-4 transition-colors hover:bg-water/40 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-6">
        <div className="min-w-0">
          <p className="truncate font-display text-lg font-semibold">{applicationTitle(a)}</p>
          <p className="truncate text-sm text-muted">
            {[a.program?.school?.name, a.scholarship?.title].filter(Boolean).join(' · ') || 'Direct application'}
          </p>
        </div>
        <div className="flex items-center gap-3 sm:justify-end">
          <span className="tnum text-sm text-muted">{a.completionPercentage}% complete</span>
          <StatusBadge status={a.status} />
          <span className="tnum hidden text-sm text-muted md:inline">{formatDate(a.updatedAt)}</span>
        </div>
      </Link>
    </li>
  );
}
