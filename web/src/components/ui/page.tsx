import { cn } from '@/lib/utils';

export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn('mb-6 flex flex-wrap items-end justify-between gap-4', className)}>
      <div className="min-w-0">
        <h1 className="text-3xl font-bold md:text-[2rem]">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Panel({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div {...props} className={cn('rounded-panel border border-line bg-white', className)} />;
}

export function Stat({
  label,
  value,
  hint,
  live,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  /** The single thing on the screen that needs attention gets the magenta mark. */
  live?: boolean;
}) {
  return (
    <div className="px-5 py-4">
      <p className="flex items-center gap-2 text-sm text-muted">
        {live && <span className="size-2 rounded-full bg-magenta" aria-hidden />}
        {label}
      </p>
      <p className="tnum mt-1 font-display text-3xl font-bold">{value}</p>
      {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
    </div>
  );
}

/** Label/value pairs, the portal's replacement for a card grid. */
export function DefinitionList({ items }: { items: { label: string; value: React.ReactNode }[] }) {
  return (
    <dl className="divide-y divide-line/70">
      {items.map((i) => (
        <div key={i.label} className="grid gap-1 px-5 py-3 sm:grid-cols-[11rem_1fr] sm:gap-4">
          <dt className="text-sm text-muted">{i.label}</dt>
          <dd className="min-w-0 break-words text-sm">{i.value || '—'}</dd>
        </div>
      ))}
    </dl>
  );
}
