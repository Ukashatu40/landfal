'use client';

import { Notice } from '@/components/ui/feedback';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api/client';
import { useApiMutation } from '@/lib/api/hooks';
import { useSession } from '@/hooks/use-session';

/** Shown until the student confirms their email; applications and payments are blocked until then. */
export function VerifyBanner() {
  const { user } = useSession();
  const resend = useApiMutation(() => api.post('/auth/resend-verification', { email: user?.email }), {
    success: 'Verification email sent. Check your inbox.',
  });

  if (!user || user.emailVerifiedAt) return null;
  return (
    <div className="mb-6">
      <Notice
        tone="warn"
        title="Verify your email to apply and pay"
        action={
          <Button size="sm" variant="secondary" loading={resend.isPending} onClick={() => resend.mutate()}>
            Resend email
          </Button>
        }
      >
        We sent a link to {user.email}. It expires after 24 hours.
      </Notice>
    </div>
  );
}
