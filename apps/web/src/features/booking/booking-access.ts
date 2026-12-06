import {manageInput} from '@amc/shared';

const storageKey = 'amc-appointment';
const appointmentPath = /^\/(?:ar|en)\/booking\/manage\/?$/;

export function parseBookingFragment(fragment: string) {
  const values = new URLSearchParams(fragment.slice(1));
  const access = manageInput.safeParse({id: values.get('id'), token: values.get('token')});
  return access.success ? access.data : null;
}

export function parseBookingLink(value: string, origin: string) {
  try {
    const link = new URL(value.trim(), origin);
    if (link.origin === origin && !link.username && !link.password && appointmentPath.test(link.pathname) && link.hash) {
      return parseBookingFragment(link.hash);
    }
  } catch {
    // The input must be a valid link to the appointment page.
  }
  return null;
}

export function bookingFragment() {
  if (appointmentPath.test(window.location.pathname) && window.location.hash) {
    return window.location.hash;
  }
  try {
    return window.sessionStorage.getItem(storageKey) ?? '';
  } catch {
    return '';
  }
}

export type BookingAccess = NonNullable<ReturnType<typeof parseBookingFragment>>;

export function rememberBookingAccess(access: BookingAccess) {
  try {
    window.sessionStorage.setItem(storageKey, '#' + new URLSearchParams(access));
  } catch {
    // The private link still works when session storage is unavailable.
  }
}
