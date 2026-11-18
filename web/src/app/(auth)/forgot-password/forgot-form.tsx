'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { api } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';
import { forgotSchema } from '@/lib/schemas';
import type { z } from 'zod';

type Values = z.infer<typeof forgotSchema>;

export function ForgotForm() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(forgotSchema) });

  const onSubmit = handleSubmit(async ({ email }) => {
    setFormError(null);
    try {
      await api.post('/auth/forgot-password', { email });
      router.push(`/reset-password?email=${encodeURIComponent(email)}`);
    } catch (e) {
      setFormError(errorMessage(e));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="mt-8 space-y-4">
      {formError && (
        <p role="alert" className="rounded-field border border-bad/30 bg-bad/5 px-3 py-2 text-sm text-bad">{formError}</p>
      )}
      <Field label="Email" error={errors.email?.message}>
        {(p) => <Input type="email" autoComplete="email" autoFocus {...p} {...register('email')} />}
      </Field>
      <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>Send code</Button>
    </form>
  );
}
