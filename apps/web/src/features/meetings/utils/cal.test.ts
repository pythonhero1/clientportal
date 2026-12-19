import { describe, it, expect } from 'vitest';
import { buildCalBookingUrl, isCalBookingSuccess, readCalFrameHeight } from './cal';

describe('Cal.com helpers', () => {
  it('prefills the signed-in client and only attaches project metadata with a token', () => {
    const url = new URL(buildCalBookingUrl({ username: 'oderinde', slug: 'free', name: 'Jane Doe', email: 'jane@acme.com', token: 'abc.def', projectId: 'p1' }));
    expect(url.pathname).toBe('/oderinde/free');
    expect(url.searchParams.get('embed')).toBe('true');
    expect(url.searchParams.get('name')).toBe('Jane Doe');
    expect(url.searchParams.get('email')).toBe('jane@acme.com');
    expect(url.searchParams.get('metadata[trackingToken]')).toBe('abc.def');
    expect(url.searchParams.get('metadata[projectId]')).toBe('p1');

    const noToken = new URL(buildCalBookingUrl({ username: 'oderinde', slug: 'free', name: '', email: '', token: null, projectId: 'p1', embed: false }));
    expect(noToken.searchParams.has('embed')).toBe(false);
    expect(noToken.searchParams.has('metadata[projectId]')).toBe(false);
  });

  it('recognises the booking-success and height messages Cal.com sends', () => {
    expect(isCalBookingSuccess({ originator: 'CAL', type: 'bookingSuccessfulV2', data: {} })).toBe(true);
    expect(isCalBookingSuccess({ originator: 'CAL', type: 'bookingSuccessful' })).toBe(true);
    expect(isCalBookingSuccess({ originator: 'CAL', type: 'availabilityLoaded' })).toBe(false);
    expect(isCalBookingSuccess({ type: 'bookingSuccessful' })).toBe(false);
    expect(readCalFrameHeight({ originator: 'CAL', type: '__dimensionChanged', data: { iframeHeight: 581 } })).toBe(589);
    expect(readCalFrameHeight({ originator: 'CAL', type: 'slotsFetched' })).toBeNull();
  });
});
