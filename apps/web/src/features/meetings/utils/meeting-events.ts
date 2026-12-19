import type { Meeting } from '../../../services/meetings-api';
import type { CalendarEvent } from '../../../services/calendar-api';

type BadgeVariant = 'success' | 'warning' | 'danger' | 'neutral' | 'accent';

function isAwaitingConfirmation(m: Meeting): boolean {
  return m.status === 'ACCEPTED' && (m as Meeting & { metadata?: { awaitingConfirmation?: boolean } }).metadata?.awaitingConfirmation === true;
}

/** Label and colour for a meeting's status, including "awaiting confirmation" requests. */
export function meetingStatusBadge(m: Meeting): { label: string; variant: BadgeVariant } {
  if (isAwaitingConfirmation(m)) return { label: 'Awaiting confirmation', variant: 'warning' };
  switch (m.status) {
    case 'ACCEPTED':
      return { label: 'Confirmed', variant: 'success' };
    case 'RESCHEDULED':
      return { label: 'Rescheduled', variant: 'accent' };
    case 'CANCELLED':
      return { label: 'Cancelled', variant: 'neutral' };
    case 'REJECTED':
      return { label: 'Declined', variant: 'danger' };
    default:
      return { label: String(m.status), variant: 'neutral' };
  }
}

/** Shows booked calls on the calendar when they are not already part of a project's events. */
export function meetingsToCalendarEvents(meetings: Meeting[]): CalendarEvent[] {
  return meetings
    .filter((m) => m.status !== 'CANCELLED' && m.status !== 'REJECTED')
    .map((m) => ({
      id: `meeting_${m.id}`,
      type: 'MEETING' as const,
      title: m.title,
      description: m.description || undefined,
      date: m.startTime,
      endDate: m.endTime,
      status: m.status,
      colorVariant: isAwaitingConfirmation(m) ? ('warning' as const) : ('primary' as const),
      metadata: {
        meetingId: m.id,
        calBookingUid: m.calBookingUid,
        meetingUrl: m.meetingUrl,
        rescheduleUrl: m.rescheduleUrl,
        cancelUrl: m.cancelUrl,
      },
    }));
}
