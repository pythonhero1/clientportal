import crypto from 'crypto';

/**
 * Secret used to sign the booking tracking token that links a Cal.com booking
 * back to a portal user and project.
 *
 * Order of preference:
 *  1. INTERNAL_SIGNING_SECRET, when configured explicitly.
 *  2. A key derived from CLERK_SECRET_KEY (always present on the live API), so
 *     no extra configuration is needed and the key is never a public constant.
 *  3. A fixed development-only value, never in production.
 *
 * Returns null in production when no secret can be derived; callers then skip
 * the token and the webhook falls back to matching the attendee's email.
 */
export function getBookingTokenSecret(): string | null {
  const explicit = process.env.INTERNAL_SIGNING_SECRET;
  if (explicit) return explicit;

  const clerkSecret = process.env.CLERK_SECRET_KEY;
  if (clerkSecret) {
    return crypto.createHmac('sha256', clerkSecret).update('portal-calcom-booking-token:v1').digest('hex');
  }

  if (process.env.NODE_ENV === 'production') return null;
  return 'portal-calcom-dev-only-secret';
}
