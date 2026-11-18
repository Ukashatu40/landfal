import type { Metadata } from 'next';
import Link from 'next/link';
import { ForgotForm } from './forgot-form';

export const metadata: Metadata = { title: 'Reset password' };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="text-3xl font-bold">Reset your password</h1>
      <p className="mt-2 text-muted">Enter your email and we will send a 6-digit code that works for 10 minutes.</p>
      <ForgotForm />
      <p className="mt-6 text-sm text-muted">
        <Link href="/login" className="font-medium text-abyss underline underline-offset-2">Back to sign in</Link>
      </p>
    </>
  );
}
