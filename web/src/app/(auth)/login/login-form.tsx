'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { PasswordInput } from '@/components/auth/fields';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { authRequest } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';
import { STAFF_ROLES, type User } from '@/lib/api/types';
import { loginSchema } from '@/lib/schemas';
import type { z } from 'zod';

type Values = z.infer<typeof loginSchema>;

/** Only allow same-site relative redirects after sign-in. */
function safeNext(next: string | null): string | null {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : null;
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const client = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(loginSchema) });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const { user } = await authRequest<{ user: User }>('login', values);
      client.setQueryData(['session'], user);
      const staff = STAFF_ROLES.includes(user.role.name);
      router.replace(safeNext(params.get('next')) ?? (staff ? '/admin' : '/portal'));
      router.refresh();
    } catch (e) {
      setFormError(errorMessage(e));
    }
  });

  return (
    <>
      <h1 className="text-3xl font-bold">Sign in</h1>
      <p className="mt-2 text-muted">Welcome back. Pick up where you left off.</p>

      <form onSubmit={onSubmit} noValidate className="mt-8 space-y-4">
        {formError && (
          <p role="alert" className="rounded-field border border-bad/30 bg-bad/5 px-3 py-2 text-sm text-bad">
            {formError}
          </p>
        )}
        <Field label="Email" error={errors.email?.message}>
          {(p) => <Input type="email" autoComplete="email" autoFocus {...p} {...register('email')} />}
        </Field>
        <Field label="Password" error={errors.password?.message}>
          {(p) => <PasswordInput autoComplete="current-password" {...p} {...register('password')} />}
        </Field>
        <div className="flex justify-end">
          <Link href="/forgot-password" className="text-sm font-medium text-shoal-dark underline underline-offset-2">
            Forgot your password?
          </Link>
        </div>
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
          Sign in
        </Button>
      </form>

      <p className="mt-6 text-sm text-muted">
        New here?{' '}
        <Link href="/signup" className="font-medium text-abyss underline underline-offset-2">
          Create an account
        </Link>
      </p>
    </>
  );
}
