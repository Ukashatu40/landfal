import type { Metadata } from 'next';
import Link from 'next/link';
import { SignupForm } from './signup-form';

export const metadata: Metadata = { title: 'Create account' };

export default function SignupPage() {
  return (
    <>
      <h1 className="text-3xl font-bold">Create your account</h1>
      <p className="mt-2 text-muted">Free to join. You can start exploring right away.</p>
      <SignupForm />
      <p className="mt-6 text-sm text-muted">
        Already registered?{' '}
        <Link href="/login" className="font-medium text-abyss underline underline-offset-2">
          Sign in
        </Link>
      </p>
      <p className="mt-4 text-xs text-muted">
        By creating an account you agree to the{' '}
        <Link href="/terms" className="underline underline-offset-2">terms of use</Link> and{' '}
        <Link href="/privacy" className="underline underline-offset-2">privacy policy</Link>.
      </p>
    </>
  );
}
