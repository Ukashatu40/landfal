'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { PasswordInput } from '@/components/auth/fields';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { api } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';
import { resetSchema } from '@/lib/schemas';
import type { z } from 'zod';

type Values = z.infer<typeof resetSchema>;

export function ResetForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(resetSchema),
    defaultValues: { email: params.get('email') ?? '', token: '', newPassword: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await api.post('/auth/reset-password', values);
      toast.success('Password updated. Sign in with your new password.');
      router.replace('/login');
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
        {(p) => <Input type="email" autoComplete="email" {...p} {...register('email')} />}
      </Field>
      <Field label="6-digit code" error={errors.token?.message}>
        {(p) => (
          <Input inputMode="numeric" autoComplete="one-time-code" maxLength={6} className="tnum tracking-[0.4em]" {...p} {...register('token')} />
        )}
      </Field>
      <Field label="New password" error={errors.newPassword?.message}>
        {(p) => <PasswordInput autoComplete="new-password" {...p} {...register('newPassword')} />}
      </Field>
      <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>Update password</Button>
    </form>
  );
}
