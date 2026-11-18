import { Notice } from '@/components/ui/feedback';

export function LegalPage({
  title,
  updated,
  sections,
}: {
  title: string;
  updated: string;
  sections: { heading: string; body: string[] }[];
}) {
  return (
    <article className="mx-auto max-w-2xl px-4 pt-10 sm:px-6">
      <h1 className="text-4xl font-extrabold sm:text-5xl">{title}</h1>
      <p className="mt-2 text-muted">Last updated {updated}</p>
      <div className="mt-6">
        <Notice tone="warn" title="Draft template">
          This text is a starting point written for review. Have a qualified lawyer adapt it to your company, your
          jurisdictions and your data practices before you launch.
        </Notice>
      </div>
      <div className="mt-8 space-y-8">
        {sections.map((s) => (
          <section key={s.heading}>
            <h2 className="text-2xl font-bold">{s.heading}</h2>
            <div className="mt-3 space-y-3 leading-relaxed">
              {s.body.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </section>
        ))}
      </div>
    </article>
  );
}
