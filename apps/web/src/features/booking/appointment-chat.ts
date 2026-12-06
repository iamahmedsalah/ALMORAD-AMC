import {services, type BookingDetail, type Locale} from '@amc/shared';
import {bookingAccessHelp, bookingManagementLink, type ChatReply} from '@amc/shared/chat';
import {bookingFragment, parseBookingFragment, type BookingAccess} from './booking-access';
import {bookingLabel} from './copy';
import {appointmentDate, BookingError, bookingFetch} from './helpers';

type AppointmentSummary = Pick<BookingDetail, 'status' | 'startsAt' | 'timezone' | 'meetingType' | 'serviceSlug' | 'isDemo' | 'reference'>;

export async function readAppointment(access: BookingAccess, signal: AbortSignal) {
  const {booking} = await bookingFetch<{booking: AppointmentSummary}>('booking/manage', access, undefined,
    AbortSignal.any([signal, AbortSignal.timeout(8000)]));
  return booking;
}

export function describeAppointment(booking: AppointmentSummary, locale: Locale) {
  const ar = locale === 'ar';
  const status = bookingLabel(locale, booking.status);
  const date = appointmentDate(booking.startsAt, locale, booking.timezone);
  const timezone = booking.timezone === 'Africa/Cairo' ? ar ? 'بتوقيت القاهرة' : 'Cairo time' : booking.timezone;
  const format = bookingLabel(locale, booking.meetingType);
  const service = services.find(item => item.slug === booking.serviceSlug)?.[locale];
  const demo = booking.isDemo ? ar ? 'ده حجز تجريبي. ' : 'This is a demo booking. ' : '';
  const past = booking.status === 'CANCELLED' || booking.status === 'COMPLETED' || booking.status === 'NO_SHOW';
  const when = ar ? past ? 'ميعاد الاجتماع كان' : 'ميعاد الاجتماع' : past ? 'It was scheduled for' : 'It is scheduled for';
  return demo + (ar
    ? `حالة حجزك${service ? ` لخدمة ${service}` : ''}: ${status}.\n${when} ${date} (${timezone}) · ${format}.`
    : `Your appointment${service ? ` for ${service}` : ''}: ${status}.\n${when} ${date} (${timezone}) · ${format}.`);
}

export function isInvalidAppointmentAccess(error: unknown) {
  return error instanceof BookingError && [400, 401, 403, 404].includes(error.status);
}

export async function replyAboutAppointment(locale: Locale, pastedLink: boolean, signal: AbortSignal): Promise<ChatReply> {
  if (pastedLink) return bookingAccessHelp(locale, true);
  const access = parseBookingFragment(bookingFragment());
  if (!access) return bookingAccessHelp(locale);

  const ar = locale === 'ar';
  const links = [bookingManagementLink(locale)];
  try {
    return {text: describeAppointment(await readAppointment(access, signal), locale), links};
  } catch (error) {
    if (signal.aborted) throw error;
    if (isInvalidAppointmentAccess(error)) {
      return {
        text: ar ? 'رابط موعدك مش صالح أو انتهت صلاحيته. تقدر تطلب رابط جديد من صفحة موعدي.' : 'Your appointment link is invalid or expired. Request a new link from the appointment page.',
        links,
      };
    }
    return {
      text: ar ? 'تفاصيل موعدك مش متاحة عندي دلوقتي. جرّب تسألني تاني أو افتح صفحة موعدي.' : 'I can’t load your appointment right now. Ask me again in a moment or open the appointment page.',
      links,
    };
  }
}
