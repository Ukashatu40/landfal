'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { PasswordInput } from '@/components/auth/fields';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { authRequest } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';
import type { User } from '@/lib/api/types';
import { signupSchema } from '@/lib/schemas';
import type { z } from 'zod';

type Values = z.infer<typeof signupSchema>;

export function SignupForm() {
  const router = useRouter();
  const client = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(signupSchema) });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const { user } = await authRequest<{ user: User }>('signup', values);
      client.setQueryData(['session'], user);
      router.replace('/portal?welcome=1');
      router.refresh();
    } catch (e) {
      setFormError(errorMessage(e));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="mt-8 space-y-4">
      {formError && (
        <p role="alert" className="rounded-field border border-bad/30 bg-bad/5 px-3 py-2 text-sm text-bad">
          {formError}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="First name" error={errors.firstName?.message}>
          {(p) => <Input autoComplete="given-name" autoFocus {...p} {...register('firstName')} />}
        </Field>
        <Field label="Last name" error={errors.lastName?.message}>
          {(p) => <Input autoComplete="family-name" {...p} {...register('lastName')} />}
        </Field>
      </div>
      <Field label="Email" error={errors.email?.message}>
        {(p) => <Input type="email" autoComplete="email" {...p} {...register('email')} />}
      </Field>
      <Field
        label="Password"
        error={errors.password?.message}
        hint="At least 8 characters with a capital letter, a lowercase letter and a number."
      >
        {(p) => <PasswordInput autoComplete="new-password" {...p} {...register('password')} />}
      </Field>
      <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
        Create account
      </Button>
    </form>
  );
}
