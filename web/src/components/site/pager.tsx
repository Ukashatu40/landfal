import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Meta } from '@/lib/api/types';

/** Link-based pagination for server-rendered lists; keeps the current filters. */
export function Pager({
  meta,
  basePath,
  params,
}: {
  meta?: Meta;
  basePath: string;
  params: Record<string, string | undefined>;
}) {
  if (!meta || meta.totalPages <= 1) return null;

  const href = (page: number) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) qs.set(k, v);
    qs.set('page', String(page));
    return `${basePath}?${qs}`;
  };
  const cls = 'rounded-field border border-line bg-white p-2 hover:bg-water';
  const off = 'pointer-events-none opacity-40';

  return (
    <nav aria-label="Pagination" className="mt-5 flex items-center justify-between text-sm">
      <p className="tnum text-muted">
        Page {meta.page} of {meta.totalPages} · {meta.total} results
      </p>
      <div className="flex gap-1">
        <Link
          href={href(meta.page - 1)}
          aria-label="Previous page"
          aria-disabled={meta.page <= 1}
          className={`${cls} ${meta.page <= 1 ? off : ''}`}
        >
          <ChevronLeft className="size-4" />
        </Link>
        <Link
          href={href(meta.page + 1)}
          aria-label="Next page"
          aria-disabled={meta.page >= meta.totalPages}
          className={`${cls} ${meta.page >= meta.totalPages ? off : ''}`}
        >
          <ChevronRight className="size-4" />
        </Link>
      </div>
    </nav>
  );
}

export function PageIntro({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-8 max-w-2xl">
      <h1 className="text-4xl font-extrabold sm:text-5xl">{title}</h1>
      {children && <p className="mt-3 text-lg text-muted">{children}</p>}
    </div>
  );
}
