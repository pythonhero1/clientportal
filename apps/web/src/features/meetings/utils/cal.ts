/** Helpers for the Cal.com booker embedded in the portal. */

export interface CalBookingUrlInput {
  username: string;
  slug: string;
  name: string;
  email: string;
  /** Signed portal token that lets the webhook link the booking to this client. */
  token?: string | null;
  projectId?: string;
  /** false for a normal full-page link. Defaults to true (iframe embed). */
  embed?: boolean;
}

export function buildCalBookingUrl({ username, slug, name, email, token, projectId, embed = true }: CalBookingUrlInput): string {
  const params = new URLSearchParams();
  if (embed) params.set('embed', 'true');
  if (name) params.set('name', name);
  if (email) params.set('email', email);
  if (token) params.set('metadata[trackingToken]', token);
  if (token && projectId) params.set('metadata[projectId]', projectId);
  return `https://cal.com/${encodeURIComponent(username)}/${encodeURIComponent(slug)}?${params.toString()}`;
}

interface CalMessage {
  originator?: string;
  type?: string;
  data?: { iframeHeight?: number };
}

function asCalMessage(data: unknown): CalMessage | null {
  if (!data || typeof data !== 'object') return null;
  const msg = data as CalMessage;
  return msg.originator === 'CAL' && typeof msg.type === 'string' ? msg : null;
}

/** Cal.com posts `bookingSuccessful` (and `bookingSuccessfulV2`) when a slot is booked or requested. */
export function isCalBookingSuccess(data: unknown): boolean {
  const msg = asCalMessage(data);
  return !!msg && msg.type!.startsWith('bookingSuccessful');
}

/** Cal.com posts `__dimensionChanged` with the booker's content height. */
export function readCalFrameHeight(data: unknown): number | null {
  const msg = asCalMessage(data);
  if (!msg || msg.type !== '__dimensionChanged') return null;
  const h = Number(msg.data?.iframeHeight);
  return Number.isFinite(h) && h > 0 ? Math.ceil(h) + 8 : null;
}
