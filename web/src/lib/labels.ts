import type { DocumentType, PaymentType } from './api/types';

export const DOCUMENT_TYPES: { value: DocumentType; label: string }[] = [
  { value: 'passport', label: 'Passport' },
  { value: 'academic_transcript', label: 'Academic transcript' },
  { value: 'cv', label: 'CV / résumé' },
  { value: 'statement_of_purpose', label: 'Statement of purpose' },
  { value: 'recommendation_letter', label: 'Recommendation letter' },
  { value: 'birth_certificate', label: 'Birth certificate' },
  { value: 'language_certificate', label: 'Language test certificate' },
  { value: 'financial_statement', label: 'Financial statement' },
  { value: 'other', label: 'Other' },
];

export const documentLabel = (type: string, custom?: string | null) =>
  type === 'other' && custom ? custom : (DOCUMENT_TYPES.find((d) => d.value === type)?.label ?? type);

export const PAYMENT_TYPES: { value: PaymentType; label: string }[] = [
  { value: 'application_fee', label: 'Application fee' },
  { value: 'processing_fee', label: 'Processing fee' },
  { value: 'tuition_fee', label: 'Tuition fee' },
  { value: 'other', label: 'Other' },
];

export const paymentTypeLabel = (t: string) => PAYMENT_TYPES.find((p) => p.value === t)?.label ?? t;

export function formatBytes(bytes: number | string): string {
  const n = Number(bytes);
  if (!n) return '—';
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
