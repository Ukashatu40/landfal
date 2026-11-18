'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Camera } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { PasswordInput } from '@/components/auth/fields';
import { Button } from '@/components/ui/button';
import { ErrorState, Skeleton } from '@/components/ui/feedback';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { PageHeader, Panel } from '@/components/ui/page';
import { useSession } from '@/hooks/use-session';
import { api, authRequest } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import { useApiMutation, useApiQuery } from '@/lib/api/hooks';
import type { Profile } from '@/lib/api/types';
import { clean, optionalNumber } from '@/lib/forms';
import { newPasswordField } from '@/lib/schemas';
import { initials } from '@/lib/format';

const profileSchema = z.object({
  dateOfBirth: z.string().optional(),
  gender: z.string().optional(),
  nationality: z.string().max(100).optional(),
  address: z.string().optional(),
  city: z.string().max(100).optional(),
  state: z.string().max(100).optional(),
  postalCode: z.string().max(20).optional(),
  highestEducation: z.string().max(200).optional(),
  fieldOfStudy: z.string().max(200).optional(),
  institutionName: z.string().max(255).optional(),
  graduationYear: z.preprocess(optionalNumber, z.number().int().min(1950, 'Enter a year after 1950').max(2100).optional()),
  gpa: z.preprocess(optionalNumber, z.number().min(0, 'GPA is between 0 and 4').max(4, 'GPA is between 0 and 4').optional()),
  linkedinUrl: z.string().url('Enter a full link starting with https://').optional().or(z.literal('')),
  bio: z.string().max(2000).optional(),
});
type ProfileValues = z.input<typeof profileSchema>;

export default function ProfilePage() {
  const { user } = useSession();
  const profile = useApiQuery<Profile>(['profile'], '/profiles', undefined, { staleTime: 0 });
  const completion = useApiQuery<{ percentage: number; missingFields: string[] }>(['profile'], profile.data ? '/profiles/completion' : null);

  const missing = profile.error instanceof ApiError && profile.error.status === 404;
  const p = profile.data?.data;

  const form = useForm<ProfileValues>({ resolver: zodResolver(profileSchema) });
  useEffect(() => {
    if (p) {
      form.reset({
        ...p,
        dateOfBirth: p.dateOfBirth?.slice(0, 10) ?? '',
        gpa: p.gpa != null ? Number(p.gpa) : undefined,
        graduationYear: p.graduationYear ?? undefined,
      } as ProfileValues);
    }
  }, [p, form]);

  const save = useApiMutation(
    (values: ProfileValues) => {
      const body = clean(profileSchema.parse(values) as Record<string, unknown>);
      return p ? api.put('/profiles', body) : api.post('/profiles', body);
    },
    { success: 'Profile saved', invalidate: [['profile'], ['dashboard']] },
  );

  const fileRef = useRef<HTMLInputElement>(null);
  const upload = useApiMutation(
    (file: File) => {
      const fd = new FormData();
      fd.append('file', file);
      return api.postForm('/profiles/upload-picture', fd);
    },
    { success: 'Photo updated', invalidate: [['profile'], ['dashboard']] },
  );

  if (profile.isError && !missing) return <ErrorState error={profile.error} onRetry={() => profile.refetch()} />;

  const { register, handleSubmit, formState: { errors, isDirty } } = form;

  return (
    <>
      <PageHeader title="Profile" description="Reviewers see this with every application. Complete at least 80% to start applying." />

      {completion.data && (
        <Panel className="mb-6 p-5">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">Profile completion</span>
            <span className="tnum text-muted">{completion.data.data.percentage}%</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-water" role="progressbar" aria-valuenow={completion.data.data.percentage} aria-valuemin={0} aria-valuemax={100} aria-label="Profile completion">
            <div className="h-full rounded-full bg-abyss transition-[width]" style={{ width: `${completion.data.data.percentage}%` }} />
          </div>
          {completion.data.data.missingFields.length > 0 && (
            <p className="mt-2 text-sm text-muted">Still missing: {completion.data.data.missingFields.map((f) => f.replace(/([A-Z])/g, ' $1').toLowerCase()).join(', ')}</p>
          )}
        </Panel>
      )}

      <Panel className="mb-6 flex items-center gap-4 p-5">
        <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-abyss text-lg font-semibold text-white">
          {p?.profilePictureUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.profilePictureUrl} alt="" className="size-full object-cover" />
          ) : (
            initials(user?.firstName, user?.lastName)
          )}
        </div>
        <div>
          <p className="font-medium">Profile photo</p>
          <p className="text-sm text-muted">JPG or PNG, up to 5 MB.</p>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png"
          className="sr-only"
          aria-label="Choose profile photo"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) upload.mutate(f);
            e.target.value = '';
          }}
        />
        <Button variant="secondary" size="sm" className="ml-auto" loading={upload.isPending} disabled={!p} onClick={() => fileRef.current?.click()}>
          <Camera className="size-4" /> Change photo
        </Button>
      </Panel>

      {profile.isLoading ? (
        <Skeleton className="h-96" />
      ) : (
        <form onSubmit={handleSubmit((v) => save.mutate(v))} noValidate className="space-y-6">
          <Panel className="p-6">
            <h2 className="mb-4 text-lg font-semibold">Personal details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Date of birth" error={errors.dateOfBirth?.message}>{(f) => <Input type="date" {...f} {...register('dateOfBirth')} />}</Field>
              <Field label="Gender" error={errors.gender?.message}>
                {(f) => (
                  <Select {...f} {...register('gender')}>
                    <option value="">Select</option>
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                    <option value="OTHER">Other</option>
                    <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
                  </Select>
                )}
              </Field>
              <Field label="Nationality" error={errors.nationality?.message}>{(f) => <Input {...f} {...register('nationality')} />}</Field>
              <Field label="Postal code" error={errors.postalCode?.message}>{(f) => <Input {...f} {...register('postalCode')} />}</Field>
              <Field label="Address" className="sm:col-span-2" error={errors.address?.message}>{(f) => <Input autoComplete="street-address" {...f} {...register('address')} />}</Field>
              <Field label="City" error={errors.city?.message}>{(f) => <Input {...f} {...register('city')} />}</Field>
              <Field label="State or region" error={errors.state?.message}>{(f) => <Input {...f} {...register('state')} />}</Field>
            </div>
          </Panel>

          <Panel className="p-6">
            <h2 className="mb-4 text-lg font-semibold">Education</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Highest qualification" error={errors.highestEducation?.message}>{(f) => <Input placeholder="e.g. Bachelor's degree" {...f} {...register('highestEducation')} />}</Field>
              <Field label="Field of study" error={errors.fieldOfStudy?.message}>{(f) => <Input {...f} {...register('fieldOfStudy')} />}</Field>
              <Field label="Institution" className="sm:col-span-2" error={errors.institutionName?.message}>{(f) => <Input {...f} {...register('institutionName')} />}</Field>
              <Field label="Graduation year" error={errors.graduationYear?.message}>{(f) => <Input type="number" inputMode="numeric" {...f} {...register('graduationYear', { valueAsNumber: true })} />}</Field>
              <Field label="GPA (out of 4.0)" error={errors.gpa?.message}>{(f) => <Input type="number" step="0.01" inputMode="decimal" {...f} {...register('gpa', { valueAsNumber: true })} />}</Field>
            </div>
          </Panel>

          <Panel className="p-6">
            <h2 className="mb-4 text-lg font-semibold">About you</h2>
            <div className="grid gap-4">
              <Field label="LinkedIn or portfolio link" error={errors.linkedinUrl?.message}>{(f) => <Input type="url" placeholder="https://" {...f} {...register('linkedinUrl')} />}</Field>
              <Field label="Short bio" hint="Optional. A few lines on your goals." error={errors.bio?.message}>{(f) => <Textarea {...f} {...register('bio')} />}</Field>
            </div>
          </Panel>

          <div className="flex justify-end">
            <Button type="submit" size="lg" loading={save.isPending} disabled={!isDirty && !!p}>{p ? 'Save changes' : 'Create profile'}</Button>
          </div>
        </form>
      )}

      <AccountSection />
    </>
  );
}

const accountSchema = z.object({
  firstName: z.string().trim().min(2, 'At least 2 characters').max(100),
  lastName: z.string().trim().min(2, 'At least 2 characters').max(100),
  phoneNumber: z.string().regex(/^\+?[1-9]\d{1,14}$/, 'Use international format, e.g. +2348012345678').optional().or(z.literal('')),
  country: z.string().max(100).optional(),
});
const passwordSchema = z.object({ currentPassword: z.string().min(1, 'Enter your current password'), newPassword: newPasswordField });

function AccountSection() {
  const { user, refetch } = useSession();
  const acct = useForm<z.input<typeof accountSchema>>({ resolver: zodResolver(accountSchema), values: user ? { firstName: user.firstName, lastName: user.lastName, phoneNumber: user.phoneNumber ?? '', country: user.country ?? '' } : undefined });
  const saveAccount = useApiMutation(
    (v: z.input<typeof accountSchema>) => api.put(`/users/${user!.id}`, clean(v as Record<string, unknown>)),
    { success: 'Account updated', onSuccess: () => refetch() },
  );

  const pw = useForm<z.input<typeof passwordSchema>>({ resolver: zodResolver(passwordSchema) });
  const changePassword = useApiMutation((v: z.input<typeof passwordSchema>) => authRequest('change-password', v), {
    success: 'Password changed',
    onSuccess: () => pw.reset(),
  });

  return (
    <>
      <h2 className="mb-4 mt-12 text-2xl font-bold">Account</h2>
      <div className="space-y-6">
        <Panel className="p-6">
          <h3 className="mb-4 text-lg font-semibold">Your details</h3>
          <form onSubmit={acct.handleSubmit((v) => saveAccount.mutate(v))} noValidate className="grid gap-4 sm:grid-cols-2">
            <Field label="First name" error={acct.formState.errors.firstName?.message}>{(f) => <Input {...f} {...acct.register('firstName')} />}</Field>
            <Field label="Last name" error={acct.formState.errors.lastName?.message}>{(f) => <Input {...f} {...acct.register('lastName')} />}</Field>
            <Field label="Phone" error={acct.formState.errors.phoneNumber?.message}>{(f) => <Input type="tel" autoComplete="tel" {...f} {...acct.register('phoneNumber')} />}</Field>
            <Field label="Country of residence" error={acct.formState.errors.country?.message}>{(f) => <Input autoComplete="country-name" {...f} {...acct.register('country')} />}</Field>
            <div className="flex items-center justify-between sm:col-span-2">
              <p className="text-sm text-muted">Signed in as {user?.email}</p>
              <Button type="submit" loading={saveAccount.isPending} disabled={!acct.formState.isDirty}>Save details</Button>
            </div>
          </form>
        </Panel>

        <Panel className="p-6">
          <h3 className="mb-1 text-lg font-semibold">Change password</h3>
          <p className="mb-4 text-sm text-muted">Changing your password signs you out everywhere else.</p>
          <form onSubmit={pw.handleSubmit((v) => changePassword.mutate(v))} noValidate className="grid gap-4 sm:grid-cols-2">
            <Field label="Current password" error={pw.formState.errors.currentPassword?.message}>{(f) => <PasswordInput autoComplete="current-password" {...f} {...pw.register('currentPassword')} />}</Field>
            <Field label="New password" error={pw.formState.errors.newPassword?.message}>{(f) => <PasswordInput autoComplete="new-password" {...f} {...pw.register('newPassword')} />}</Field>
            <div className="flex justify-end sm:col-span-2"><Button type="submit" variant="secondary" loading={changePassword.isPending}>Update password</Button></div>
          </form>
        </Panel>
      </div>
    </>
  );
}
