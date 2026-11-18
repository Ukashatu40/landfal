import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { ResetForm } from './reset-form';

export const metadata: Metadata = { title: 'Choose a new password' };

export default function ResetPasswordPage() {
  return (
    <>
      <h1 className="text-3xl font-bold">Choose a new password</h1>
      <p className="mt-2 text-muted">Enter the code we emailed you. Codes expire after 10 minutes.</p>
      <Suspense>
        <ResetForm />
      </Suspense>
      <p className="mt-6 text-sm text-muted">
        No code?{' '}
        <Link href="/forgot-password" className="font-medium text-abyss underline underline-offset-2">Request a new one</Link>
      </p>
    </>
  );
}
