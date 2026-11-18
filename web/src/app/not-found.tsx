import { RouteChart } from '@/components/brand/chart';
import { LinkButton } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="mx-auto grid min-h-dvh max-w-5xl items-center gap-10 px-6 py-16 md:grid-cols-2">
      <div>
        <h1 className="text-5xl font-extrabold">Off the chart</h1>
        <p className="mt-4 max-w-sm text-lg text-muted">We could not find that page. It may have moved, or the link may be mistyped.</p>
        <div className="mt-8 flex gap-3">
          <LinkButton href="/">Go to the home page</LinkButton>
          <LinkButton href="/programs" variant="secondary">Search programs</LinkButton>
        </div>
      </div>
      <div className="overflow-hidden rounded-panel border border-line" aria-hidden>
        <RouteChart className="block aspect-[880/600] w-full" />
      </div>
    </div>
  );
}
