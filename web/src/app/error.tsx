'use client';

import { Button } from '@/components/ui/button';

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-6">
      <h1 className="text-4xl font-extrabold">Something went wrong</h1>
      <p className="mt-3 text-muted">We hit an unexpected problem loading this page. Your data is safe. Try again, and if it keeps happening, contact support.</p>
      <div className="mt-6"><Button onClick={reset}>Try again</Button></div>
    </div>
  );
}
