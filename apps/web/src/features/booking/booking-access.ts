import {manageInput} from '@amc/shared';

const storageKey = 'amc-appointment';

export function parseBookingFragment(fragment: string) {
  const values = new URLSearchParams(fragment.slice(1));
  const access = manageInput.safeParse({id: values.get('id'), token: values.get('token')});
  return access.success ? access.data : null;
}

export function bookingFragment() {
  if (/^\/(?:ar|en)\/booking\/manage\/?$/.test(window.location.pathname) && window.location.hash) {
    return window.location.hash;
  }
  try {
    return window.sessionStorage.getItem(storageKey) ?? '';
  } catch {
    return '';
  }
}

export function rememberBookingAccess(access: NonNullable<ReturnType<typeof parseBookingFragment>>) {
  try {
    window.sessionStorage.setItem(storageKey, '#' + new URLSearchParams(access));
  } catch {
    // The private link still works when session storage is unavailable.
  }
}
