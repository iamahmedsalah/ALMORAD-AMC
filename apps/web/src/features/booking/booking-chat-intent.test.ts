import {expect, it} from 'vitest';
import {bookingChatDate, bookingChatHint} from './booking-chat-intent';
import {parseBookingLink} from './booking-access';

it('uses the booking token only from a same-origin appointment fragment', () => {
  const origin = 'https://studio.example.invalid';
  const access = {id: 'e3b13221-e184-4bfb-ba38-49d6e143cf07', token: 'a'.repeat(64)};
  const fragment = `#${new URLSearchParams(access)}`;
  expect(parseBookingLink(`${origin}/ar/booking/manage${fragment}`, origin)).toEqual(access);
  expect(parseBookingLink(`/en/booking/manage${fragment}`, origin)).toEqual(access);
  expect(parseBookingLink(`https://other.example.invalid/ar/booking/manage${fragment}`, origin)).toBeNull();
  expect(parseBookingLink(`/en/booking/manage?${new URLSearchParams(access)}`, origin)).toBeNull();
  expect(parseBookingLink(`/ar/services${fragment}`, origin)).toBeNull();
});

it.each([
  ['عايز أحجز بكرة أونلاين لخدمة الهوية البصرية', {serviceSlug: 'branding', meetingType: 'ONLINE', date: 1}],
  ['Can we book an in-person company website consultation on 2027-01-12?', {serviceSlug: 'company-websites-landing-pages', meetingType: 'IN_PERSON', date: '2027-01-12'}],
  ['ممكن نحجز اجتماع يوم ٢٠٢٧-٠١-١٢؟', {date: '2027-01-12'}],
  ['Schedule a meeting the day after tomorrow', {date: 2}],
  ['عايز معاد بكرة أونلاين', {meetingType: 'ONLINE', date: 1}],
])('prefills clear public booking preferences from %s', (message, expected) => {
  expect(bookingChatHint(message)).toMatchObject(expected);
});

it.each(['حجز اجتماع', 'Book a meeting', 'ممكن تحجزلي معاد؟'])('opens the form without guessing preferences for %s', message => {
  expect(bookingChatHint(message)).toEqual({serviceSlug: undefined, meetingType: undefined, date: undefined});
});

it.each(['حجزي اتأكد؟', 'حجز مش شغال', 'لا تحجز اجتماع', 'Cancel my appointment', 'Book a meeting with this token=' + 'a'.repeat(64), 'Do not book a meeting'])('leaves %s outside new booking', message => {
  expect(bookingChatHint(message)).toBeUndefined();
});

it('uses the configured timezone for relative dates and rejects invalid or out-of-horizon dates', () => {
  const now = new Date('2027-01-09T22:15:00Z');
  expect(bookingChatDate(1, 'Africa/Cairo', 30, now)).toBe('2027-01-11');
  expect(bookingChatDate(1, 'UTC', 30, now)).toBe('2027-01-10');
  expect(bookingChatDate('2027-02-30', 'Africa/Cairo', 90, now)).toBe('2027-01-10');
  expect(bookingChatDate('2027-03-30', 'Africa/Cairo', 30, now)).toBe('2027-01-10');
});
