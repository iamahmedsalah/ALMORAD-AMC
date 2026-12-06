'use client';

import {useEffect, useId, useRef, useState} from 'react';
import type {Locale} from '@amc/shared';
import {bookingManagementLink} from '@amc/shared/chat';
import {IconButton} from '../../components/ui/animated-icon';
import {SolarIcon} from '../../components/ui/solar-icon';
import {describeAppointment, isInvalidAppointmentAccess, readAppointment} from './appointment-chat';
import {bookingFragment, parseBookingFragment, parseBookingLink, rememberBookingAccess, type BookingAccess} from './booking-access';
import {bookingCopy} from './copy';
import {managementLink} from './helpers';
import {RecoverAppointment} from './recover';
import './chat-booking.css';

type Outcome = {text: string; reference: string; href: string};
type ErrorKind = 'format' | 'invalid' | 'unavailable';

export function ChatAppointmentStatus({locale, pastedAccess, useLink = false, onFinish}: {
  locale: Locale; pastedAccess?: BookingAccess | null; useLink?: boolean; onFinish: () => void;
}) {
  const ar = locale === 'ar';
  const title = ar ? 'حالة موعدي' : 'My appointment status';
  const closeLabel = ar ? 'اقفل استعلام الموعد' : 'Close appointment lookup';
  const titleId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const [request, setRequest] = useState<BookingAccess | null>(() => useLink ? pastedAccess ?? null
    : typeof window === 'undefined' ? null : parseBookingFragment(bookingFragment()));
  const [view, setView] = useState<'recover' | 'link'>(useLink ? 'link' : 'recover');
  const [closed, setClosed] = useState(false);
  const [link, setLink] = useState('');
  const [error, setError] = useState<ErrorKind>();
  const [result, setResult] = useState<Outcome>();
  const checking = Boolean(request) && !error && !result;
  const manage = bookingManagementLink(locale);

  useEffect(() => { heading.current?.focus(); }, [closed, result, view]);

  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    void readAppointment(request, controller.signal).then(booking => {
      if (controller.signal.aborted) return;
      rememberBookingAccess(request);
      setResult({text: describeAppointment(booking, locale), reference: booking.reference,
        href: managementLink(locale, request.id, request.token)});
      setLink('');
      onFinish();
    }).catch(failure => {
      if (!controller.signal.aborted) setError(isInvalidAppointmentAccess(failure) ? 'invalid' : 'unavailable');
    });
    return () => controller.abort();
  }, [locale, onFinish, request]);

  const errorText = error === 'format' ? ar ? 'استخدم رابط موعدي من رسالة الحجز.' : 'Use the appointment link from your booking email.'
    : error === 'invalid' ? ar ? 'رابط الموعد غير صالح أو انتهت صلاحيته.' : 'The appointment link is invalid or expired.'
      : ar ? 'تعذر تحميل حالة الموعد. جرّب بعد شوية.' : 'Couldn’t load the appointment status. Try again shortly.';

  if (closed) return <h3 ref={heading} tabIndex={-1} role="status">{ar ? 'اتقفل استعلام الموعد.' : 'Appointment lookup closed.'}</h3>;
  return <section className="mc-booking" aria-labelledby={titleId} aria-busy={checking}>
    <div className="mc-booking-heading">
      <h3 id={titleId} ref={heading} tabIndex={-1}>{title}</h3>
      {!result && <IconButton name="close-linear" label={closeLabel} size={20} className="mc-booking-icon-button" onClick={() => {
        setRequest(null);
        setLink('');
        setClosed(true);
        onFinish();
      }}/>}
    </div>
    <div className="mc-booking-stage" key={checking ? 'loading' : result ? 'found' : view}>
      {checking ? <p role="status" className="mc-booking-status-note"><SolarIcon name="clock-circle-linear"/>{ar ? 'جارٍ التحقق من الموعد…' : 'Checking your appointment…'}</p>
        : result ? <>
          <p className="mc-booking-status-note"><SolarIcon name="calendar-linear"/><span className="mc-booking-summary">{result.text}</span></p>
          {result.reference && <p>{bookingCopy(locale).reference} <bdi>{result.reference}</bdi></p>}
          <a className="mc-booking-action" href={result.href} rel="noreferrer"><SolarIcon name="lock-keyhole-linear"/>{manage.label}</a>
        </> : <>
          {error && <p role="alert">{errorText}</p>}
          {view === 'recover' ? <RecoverAppointment locale={locale} appearance="chat"/> :
            <form className="mc-booking-fields" noValidate onSubmit={event => {
              event.preventDefault();
              const access = parseBookingLink(link, window.location.origin);
              if (!access) { setError('format'); return; }
              setError(undefined);
              setRequest(access);
            }}>
              <label>{ar ? 'رابط موعدي من الإيميل' : 'Appointment link from your email'}
                <input type="password" dir="ltr" autoComplete="off" spellCheck={false} maxLength={512} required value={link}
                  onChange={event => setLink(event.target.value)} aria-invalid={error === 'format' || error === 'invalid'}/>
              </label>
              <button type="submit" disabled={!link.trim()}><SolarIcon name="calendar-linear"/>{ar ? 'اعرض حالة الموعد' : 'View appointment status'}</button>
            </form>}
          <button type="button" className="mc-booking-action" onClick={() => {
            setError(undefined);
            setRequest(null);
            setLink('');
            setView(view === 'recover' ? 'link' : 'recover');
          }}><SolarIcon name={view === 'recover' ? 'lock-keyhole-linear' : 'letter-linear'}/>{view === 'recover'
            ? ar ? 'معايا الرابط الخاص' : 'I have my private link'
            : ar ? 'استرجع الرابط بالإيميل' : 'Recover the link by email'}</button>
        </>}
    </div>
  </section>;
}
