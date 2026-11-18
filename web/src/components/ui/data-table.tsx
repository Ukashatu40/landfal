import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { EmptyState, Skeleton } from './feedback';
import type { Meta } from '@/lib/api/types';

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => React.ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[] | undefined;
  rowKey: (row: T) => string | number;
  loading?: boolean;
  empty?: { title: string; description?: string; action?: React.ReactNode };
  /** Makes the first column a real link and the whole row clickable (keyboard reachable). */
  rowHref?: (row: T) => string;
  /** Accessible name of the table, e.g. "Programs". */
  label?: string;
}

/** The column holding row buttons; on phones it moves to the bottom of each card. */
const isActions = (c: Column<unknown>) => c.key === 'actions';

export function DataTable<T>({ columns, rows, rowKey, loading, empty, rowHref, label }: DataTableProps<T>) {
  if (!loading && rows && rows.length === 0) {
    return <EmptyState title={empty?.title ?? 'Nothing here yet'} action={empty?.action}>{empty?.description}</EmptyState>;
  }

  const [first, ...rest] = columns;
  const actions = rest.find((c) => isActions(c as Column<unknown>));
  const details = rest.filter((c) => !isActions(c as Column<unknown>));
  const titleCell = (row: T) =>
    rowHref ? (
      <Link
        href={rowHref(row)}
        className="rounded-sm after:absolute after:inset-0 after:content-[''] hover:underline focus-visible:outline-offset-4"
      >
        {first.cell(row)}
      </Link>
    ) : (
      first.cell(row)
    );

  if (loading || !rows) {
    return (
      <div role="status" aria-busy="true" className="rounded-panel border border-line bg-white">
        <span className="sr-only">Loading…</span>
        <ul className="divide-y divide-line/70" aria-hidden>
          {Array.from({ length: 5 }).map((_, i) => (
            <li key={i} className="flex items-center gap-4 px-4 py-4">
              <Skeleton className="h-4 w-2/5" />
              <Skeleton className="ml-auto h-4 w-16" />
              <Skeleton className="hidden h-4 w-24 md:block" />
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <>
      {/* Phones: one card per row, every field labelled, actions always visible. */}
      <ul aria-label={label} className="divide-y divide-line/70 rounded-panel border border-line bg-white md:hidden">
        {rows.map((row) => (
          <li key={rowKey(row)} className={cn('relative px-4 py-3.5', rowHref && 'active:bg-water/40')}>
            <div className="min-w-0 break-words text-sm">{titleCell(row)}</div>
            {details.length > 0 && (
              <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
                {details.map((c) => (
                  <div key={c.key} className="min-w-0">
                    <dt className="sr-only">{c.header}</dt>
                    <dd className="min-w-0 break-words">{c.cell(row)}</dd>
                  </div>
                ))}
              </dl>
            )}
            {actions && (
              <div className="relative z-10 mt-3 flex flex-wrap gap-2 [&>*]:flex-wrap [&>*]:justify-start">
                {actions.cell(row)}
              </div>
            )}
          </li>
        ))}
      </ul>

      {/* Tablet and up: a real table. */}
      <div className="hidden overflow-x-auto rounded-panel border border-line bg-white md:block">
        <table className="w-full text-left text-sm">
          {label && <caption className="sr-only">{label}</caption>}
          <thead className="border-b border-line bg-water/50 text-muted">
            <tr>
              {columns.map((c) => (
                <th key={c.key} scope="col" className={cn('px-4 py-3 font-medium', c.className)}>
                  {isActions(c as Column<unknown>) ? <span className="sr-only">Actions</span> : c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {rows.map((row) => (
              <tr key={rowKey(row)} className={cn('relative align-middle', rowHref && 'hover:bg-water/40')}>
                {columns.map((c, i) => (
                  <td
                    key={c.key}
                    className={cn('px-4 py-3.5', isActions(c as Column<unknown>) && 'relative z-10', c.className)}
                  >
                    {i === 0 ? titleCell(row) : c.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function Pagination({ meta, onPage }: { meta?: Meta; onPage: (page: number) => void }) {
  if (!meta || meta.totalPages <= 1) return null;
  const from = (meta.page - 1) * meta.limit + 1;
  const to = Math.min(meta.page * meta.limit, meta.total);
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-4 pt-4 text-sm">
      <p className="tnum text-muted">
        {from}–{to} of {meta.total}
      </p>
      <div className="flex items-center gap-1">
        <button
          onClick={() => onPage(meta.page - 1)}
          disabled={meta.page <= 1}
          aria-label="Previous page"
          className="rounded-field border border-line bg-white p-2 hover:bg-water disabled:opacity-40"
        >
          <ChevronLeft className="size-4" aria-hidden />
        </button>
        <span className="tnum px-3" aria-live="polite">
          {meta.page} / {meta.totalPages}
        </span>
        <button
          onClick={() => onPage(meta.page + 1)}
          disabled={meta.page >= meta.totalPages}
          aria-label="Next page"
          className="rounded-field border border-line bg-white p-2 hover:bg-water disabled:opacity-40"
        >
          <ChevronRight className="size-4" aria-hidden />
        </button>
      </div>
    </nav>
  );
}
