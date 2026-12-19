import React, { useEffect, useMemo, useState } from 'react';
import { Dialog } from '../../../components/ui/Dialog';
import { Button } from '../../../components/ui/Button';
import { Spinner } from '../../../components/ui/Spinner';
import { fetchBookingToken, fetchEventTypes } from '../../../services/meetings-api';
import type { BookingTokenResponse } from '../../../services/meetings-api';
import { useCurrentUser } from '../../../services/session';
import { CheckCircle2, ExternalLink, Mail } from 'lucide-react';
import { buildCalBookingUrl, isCalBookingSuccess, readCalFrameHeight } from '../utils/cal';

export interface CalComEmbedModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The client's project, when they have one. Without it the call is booked as a general call. */
  projectId?: string;
  onBookingSuccess?: () => void;
}

type EventType = { id: number; title: string; slug: string; lengthInMinutes: number };

const DEFAULT_TOKEN: BookingTokenResponse = { token: null, expiresAt: '', calUsername: 'oderinde', eventSlug: 'free' };
const MIN_FRAME_HEIGHT = 560;

export const CalComEmbedModal: React.FC<CalComEmbedModalProps> = ({ open, onOpenChange, projectId, onBookingSuccess }) => {
  const user = useCurrentUser();
  const [tokenData, setTokenData] = useState<BookingTokenResponse>(DEFAULT_TOKEN);
  const [eventTypes, setEventTypes] = useState<EventType[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [frameLoaded, setFrameLoaded] = useState(false);
  const [frameHeight, setFrameHeight] = useState(MIN_FRAME_HEIGHT);
  const [bookingConfirmed, setBookingConfirmed] = useState(false);

  useEffect(() => {
    if (!open) {
      setBookingConfirmed(false);
      setFrameLoaded(false);
      return;
    }

    let alive = true;
    setIsLoading(true);
    Promise.all([
      // The token only links the booking to this client's project; booking still works without it.
      fetchBookingToken(projectId).catch(() => DEFAULT_TOKEN),
      fetchEventTypes().catch(() => [] as EventType[]),
    ]).then(([token, types]) => {
      if (!alive) return;
      setTokenData(token);
      const visible = (types || []).filter((t) => t.slug !== 'secret');
      setEventTypes(visible);
      setSelectedSlug(
        visible.some((t) => t.slug === token.eventSlug) ? token.eventSlug : visible[0]?.slug || token.eventSlug,
      );
      setIsLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [open, projectId]);

  // Cal.com's booker reports its height and a successful booking through postMessage.
  useEffect(() => {
    if (!open) return;
    const onMessage = (e: MessageEvent) => {
      if (!/(^|\.)cal\.com$/.test(new URL(e.origin || 'http://x').hostname)) return;
      const height = readCalFrameHeight(e.data);
      if (height) setFrameHeight(Math.max(MIN_FRAME_HEIGHT, height));
      if (isCalBookingSuccess(e.data)) {
        setBookingConfirmed(true);
        onBookingSuccess?.();
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [open, onBookingSuccess]);

  const urlInput = {
    username: tokenData.calUsername || 'oderinde',
    slug: selectedSlug || tokenData.eventSlug || 'free',
    name: user?.name || '',
    email: user?.email || '',
    token: tokenData.token,
    projectId,
  };
  const calUrl = useMemo(() => buildCalBookingUrl(urlInput), [JSON.stringify(urlInput)]); // eslint-disable-line react-hooks/exhaustive-deps
  const fullPageUrl = buildCalBookingUrl({ ...urlInput, embed: false });

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Book a call with Stephen"
      description="Pick a time that suits you. You’ll get a confirmation email from Cal.com."
      className="w-[calc(100%-1.5rem)] max-w-5xl max-h-[calc(100dvh-1.5rem)] overflow-y-auto p-4 sm:p-6"
    >
      <div className="space-y-4">
        {eventTypes.length > 1 && !bookingConfirmed && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[var(--muted-text)] font-medium">Call type</span>
            {eventTypes.map((et) => (
              <button
                key={et.id}
                type="button"
                onClick={() => {
                  setSelectedSlug(et.slug);
                  setFrameLoaded(false);
                }}
                className={`px-3 py-1.5 text-xs rounded-full border transition-colors cursor-pointer ${
                  selectedSlug === et.slug
                    ? 'bg-[var(--primary-soft)] text-[var(--primary-link)] border-[var(--primary)]/30 font-semibold'
                    : 'bg-[var(--surface)] text-[var(--muted-text)] hover:text-[var(--text)] border-[var(--border)]'
                }`}
              >
                {et.title} · {et.lengthInMinutes} min
              </button>
            ))}
          </div>
        )}

        {isLoading ? (
          <div className="h-[420px] flex flex-col items-center justify-center gap-3">
            <Spinner size="lg" />
            <p className="text-xs text-[var(--muted-text)]">Loading Stephen’s availability…</p>
          </div>
        ) : bookingConfirmed ? (
          <div className="flex flex-col items-center justify-center text-center gap-3 px-6 py-14 rounded-[var(--radius-card)] border border-[var(--success-border,rgb(47_179_111/25%))] bg-[var(--success-soft,rgb(47_179_111/8%))]">
            <CheckCircle2 className="w-12 h-12 text-[#2fb36f]" />
            <h3 className="text-lg font-semibold text-[var(--text)]">Your booking request is in</h3>
            <p className="text-sm text-[var(--muted-text)] max-w-md">
              Cal.com has emailed you the details. Stephen will confirm the time, and the call will show up on this page with
              its video link.
            </p>
            {user?.email && (
              <p className="inline-flex items-center gap-1.5 text-xs text-[var(--muted-text)]">
                <Mail className="w-3.5 h-3.5" /> Sent to {user.email}
              </p>
            )}
            <Button variant="primary" size="sm" onClick={() => onOpenChange(false)} className="mt-2">
              Done
            </Button>
          </div>
        ) : (
          <>
            <div
              className="relative w-full rounded-[var(--radius-card)] overflow-hidden border border-[var(--border)] bg-white"
              style={{ height: frameHeight }}
            >
              {!frameLoaded && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[var(--surface)]">
                  <Spinner size="lg" />
                  <p className="text-xs text-[var(--muted-text)]">Loading calendar…</p>
                </div>
              )}
              <iframe
                key={calUrl}
                title="Book a call with Stephen"
                src={calUrl}
                onLoad={() => setFrameLoaded(true)}
                className="w-full h-full border-0"
                allow="payment; fullscreen"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-[var(--muted-text)]">
              <span>
                Booking as <strong className="text-[var(--text)] font-medium">{user?.email || 'your portal account'}</strong>. Use
                this email so the call appears in your portal.
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.open(fullPageUrl, '_blank', 'noopener')}
                rightIcon={<ExternalLink className="w-3.5 h-3.5" />}
              >
                Open in a new tab
              </Button>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
};
