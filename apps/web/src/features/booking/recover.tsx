'use client';

import {useRef, useState} from 'react';
import {useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {recoverBookingInput, type Locale} from '@amc/shared';
import {SolarIcon} from '@/components/ui/solar-icon';
import {BookingError, bookingFetch} from './helpers';
import {BookingLoading} from './loading-state';

type State = 'idle' | 'sending' | 'sent' | 'error' | 'limited';

export function RecoverAppointment({locale, appearance}: {locale: Locale; appearance?: 'chat'}) {
  const ar = locale === 'ar';
  const chat = appearance === 'chat';
  const {register, handleSubmit, reset, formState: {errors}} = useForm({
    resolver: zodResolver(recoverBookingInput), defaultValues: {identifier: '', locale},
  });
  const [state, setState] = useState<State>('idle');
  const inFlight = useRef(false);

  async function submit(input: {identifier: string; locale: Locale}) {
    if (inFlight.current) return;
    inFlight.current = true;
    setState('sending');
    try {
      await bookingFetch('booking/recover', input, undefined, AbortSignal.timeout(8000));
      reset();
      setState('sent');
    } catch (error) {
      setState(error instanceof BookingError && error.status === 429 ? 'limited' : 'error');
    } finally {
      inFlight.current = false;
    }
  }

  const sent = ar ? 'لو فيه موعد قادم مطابق، هنطلب إرسال رابط إلى البريد المسجّل. راجع الرسائل غير المرغوب فيها كمان.'
    : 'If there’s a matching upcoming appointment, we’ll request an email to the saved address. Check spam too.';
  const invalid = ar ? 'اكتب بريد إلكتروني أو رقم هاتف صالح.' : 'Enter a valid email address or phone number.';
  const error = ar ? 'تعذر طلب الرابط. جرّب بعد شوية.' : 'Couldn’t request the link. Try again shortly.';
  const limited = ar ? 'طلبات كتير. استنى شوية قبل ما تجرّب تاني.' : 'Too many requests. Wait a moment before trying again.';
  const loading = ar ? 'جارٍ طلب الرابط الآمن…' : 'Requesting your secure link…';
  const content = state === 'sent' ? <p role="status" className={chat ? 'mc-booking-status-note' : undefined}><SolarIcon name="letter-linear"/>{sent}</p>
    : <form className={chat ? 'mc-booking-fields' : 'staff-form'} method="post" action="/api/booking/recover" noValidate onSubmit={event => { void handleSubmit(submit)(event); }}>
      <label>{ar ? 'البريد أو رقم الهاتف المستخدم في الحجز' : 'Email or phone used to book'}
        <input {...register('identifier')} type="text" dir="ltr" autoComplete="email" required maxLength={254} disabled={state === 'sending'} aria-invalid={Boolean(errors.identifier)}/>
      </label>
      {errors.identifier && <p role="alert">{invalid}</p>}
      {state === 'error' && <p role="alert">{error}</p>}
      {state === 'limited' && <p role="alert">{limited}</p>}
      <button type="submit" className={chat ? undefined : 'button button-primary'} disabled={state === 'sending'} aria-busy={state === 'sending'}>
        <SolarIcon name="letter-linear"/>{state === 'sending' && chat ? loading : ar ? 'أرسل رابط موعدي' : 'Email my appointment link'}
      </button>
      {state === 'sending' && !chat && <BookingLoading label={loading}/>}
    </form>;

  if (chat) return content;
  return <section className="staff-panel appointment-recovery">
    <h2><SolarIcon name="lock-keyhole-linear"/>{ar ? 'ابحث عن موعدك' : 'Find your appointment'}</h2>
    <p>{ar ? 'سنطلب إرسال رابط خاص إلى البريد المسجّل مع الموعد.' : 'We’ll request a private link to the email saved with the appointment.'}</p>
    {content}
  </section>;
}
