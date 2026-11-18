import { RouteChart } from '@/components/brand/chart';
import { Logo } from '@/components/brand/logo';
import { brand } from '@/config/brand';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
      <div className="flex flex-col px-4 py-6 sm:px-10">
        <Logo />
        <main id="main" className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          {children}
        </main>
        <p className="text-sm text-muted">© {new Date().getFullYear()} {brand.name}</p>
      </div>
      <aside className="hidden items-center border-l border-line bg-water/50 p-10 lg:flex" aria-hidden>
        <div className="w-full overflow-hidden rounded-panel border border-line">
          <RouteChart className="block aspect-[880/600] w-full" />
        </div>
      </aside>
    </div>
  );
}
