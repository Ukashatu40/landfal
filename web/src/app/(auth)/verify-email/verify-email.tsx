'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, XCircle } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { LinkButton } from '@/components/ui/button';
import { Spinner } from '@/components/ui/feedback';
import { api } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';

export function VerifyEmail() {
  const params = useSearchParams();
  const client = useQueryClient();
  const email = params.get('email');
  const token = params.get('token');
  const fired = useRef(false);

  const verify = useMutation({
    mutationFn: () => api.post('/auth/verify-email', { email, token }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['session'] }),
  });

  useEffect(() => {
    // The link is single-purpose, so verify as soon as the page opens (once).
    if (email && token && !fired.current) {
      fired.current = true;
      verify.mutate();
    }
  }, [email, token, verify]);

  if (!email || !token) {
    return (
      <Result tone="bad" title="This link is incomplete">
        Open the verification link from your email again, or request a new one from your portal.
      </Result>
    );
  }
  if (verify.isSuccess) {
    return (
      <Result tone="ok" title="Email verified">
        You can now apply to programs and make payments.
        <div className="mt-6"><LinkButton href="/portal">Go to my portal</LinkButton></div>
      </Result>
    );
  }
  if (verify.isError) {
    return (
      <Result tone="bad" title="We could not verify your email">
        {errorMessage(verify.error)} Sign in and request a new link from your portal.
        <div className="mt-6"><LinkButton href="/login">Sign in</LinkButton></div>
      </Result>
    );
  }
  return (
    <div className="flex items-center gap-3" role="status">
      <Spinner />
      <p>Verifying your email…</p>
    </div>
  );
}

function Result({ tone, title, children }: { tone: 'ok' | 'bad'; title: string; children: React.ReactNode }) {
  const Icon = tone === 'ok' ? CheckCircle2 : XCircle;
  return (
    <div>
      <Icon className={tone === 'ok' ? 'size-10 text-ok' : 'size-10 text-bad'} aria-hidden />
      <h1 className="mt-4 text-3xl font-bold">{title}</h1>
      <div className="mt-2 text-muted">{children}</div>
    </div>
  );
}
