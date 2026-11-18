import type { Metadata } from 'next';
import { LegalPage } from '@/components/site/legal';
import { brand } from '@/config/brand';

export const metadata: Metadata = { title: 'Terms of use' };

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of use"
      updated="26 October 2026"
      sections={[
        {
          heading: 'Using the service',
          body: [
            `${brand.name} helps you find study programs and scholarships, prepare applications and pay related fees. You must be at least 16 years old, or have a parent or guardian's consent, to create an account.`,
            'Keep your password private. You are responsible for activity on your account, and you must tell us promptly if you think someone else has accessed it.',
          ],
        },
        {
          heading: 'What you submit',
          body: [
            'Information and documents you provide must be accurate and belong to you. Submitting false or forged documents can lead to closing your account and to the withdrawal of your applications.',
            'You keep ownership of your documents. You allow us to store them and share them with the people who review your applications, and only for that purpose.',
          ],
        },
        {
          heading: 'Applications and decisions',
          body: [
            'Schools and scholarship providers make their own admission and funding decisions. We do not guarantee admission, funding, or a visa outcome.',
          ],
        },
        {
          heading: 'Fees and refunds',
          body: [
            'Fees shown at checkout are charged by our payment partners. Refund eligibility is described at the time of payment and may depend on the stage of your application.',
          ],
        },
        {
          heading: 'Changes and contact',
          body: [
            'We may update these terms. If a change is significant we will tell you by email or in the app before it takes effect.',
            `Questions? Contact ${brand.supportEmail}.`,
          ],
        },
      ]}
    />
  );
}
