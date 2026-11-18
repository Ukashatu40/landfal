import { ServiceUnavailableException } from '@nestjs/common';

/**
 * Third-party credentials (Stripe, Paystack, Cloudinary) are required in
 * production but optional in development, so the API boots without accounts.
 * Features that need a missing integration fail with a clear 503 instead.
 */
export function requireIntegration(
  value: string | undefined,
  name: string,
): string {
  if (!value || value === 'placeholder' || value.endsWith('_placeholder')) {
    throw new ServiceUnavailableException(
      `${name} is not configured on this server.`,
    );
  }
  return value;
}

export function isIntegrationConfigured(
  value: string | undefined,
): value is string {
  return !!value && value !== 'placeholder' && !value.endsWith('_placeholder');
}
