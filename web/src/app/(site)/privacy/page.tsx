import type { Metadata } from 'next';
import { LegalPage } from '@/components/site/legal';
import { brand } from '@/config/brand';

export const metadata: Metadata = { title: 'Privacy' };

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy"
      updated="26 October 2026"
      sections={[
        {
          heading: 'What we collect',
          body: [
            'Account details (name, email, phone, country), your profile (education history, nationality, date of birth), the documents you upload, and the applications and payments you make.',
            'We also keep basic technical logs, such as IP address and browser, to keep the service secure.',
          ],
        },
        {
          heading: 'How we use it',
          body: [
            'To run your account, process applications and payments, let reviewers assess your documents, and send you service emails such as verification links, receipts and decisions.',
            'We do not sell your personal data.',
          ],
        },
        {
          heading: 'Who sees it',
          body: [
            'Staff who review applications can open your documents through short-lived private links. Payment providers (Paystack and Stripe) process card payments; we never see your full card number. Schools and scholarship providers receive what an application needs.',
          ],
        },
        {
          heading: 'Your choices',
          body: [
            'You can update your profile and delete documents that are not yet approved. To request a copy of your data or deletion of your account, contact us.',
          ],
        },
        {
          heading: 'Contact',
          body: [`Write to ${brand.supportEmail} about anything in this policy.`],
        },
      ]}
    />
  );
}
