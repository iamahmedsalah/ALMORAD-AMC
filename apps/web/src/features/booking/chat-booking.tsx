'use client';

import {useEffect, useId, useRef, useState} from 'react';
import {bookingDurations, manageInput, services, type BookingDetail, type CreateBooking, type Locale, type Schedule} from '@amc/shared';
import {bookingManagementLink, chatNavigation} from '@amc/shared/chat';
import {AnimatedIcon, IconButton} from '../../components/ui/animated-icon';
import {SolarIcon, type SolarName} from '../../components/ui/solar-icon';
import {rememberBookingAccess} from './booking-access';
import {bookingChatDate, type BookingChatHint} from './booking-chat-intent';
import {BookingClientFields, useBookingDetails, type BookingClientDetails} from './booking-client-fields';
import {BookingSelect} from './booking-select';
import {bookingCopy, bookingDeliveryCopy, bookingLabel} from './copy';
import {addDays, appointmentDate, BookingError, bookingFetch, businessDate, managementLink} from './helpers';
import {SlotPicker} from './slot-picker';
import './chat-booking.css';

type Step = 'options' | 'slots' | 'details' | 'review' | 'done' | 'cancelled';
const stepIcons = {
  options: 'layers-linear', slots: 'calendar-linear', details: 'user-linear', review: 'document-text-linear', done: 'check-circle-linear',
} satisfies Record<Exclude<Step, 'cancelled'>, SolarName>;
const steps = Object.keys(stepIcons) as (keyof typeof stepIcons)[];
type Config = {enabled: boolean; schedule: Schedule | null};
type Receipt = Pick<BookingDetail, 'reference' | 'status' | 'startsAt' | 'timezone' | 'meetingType'> & {emailStatus: string; accessHref: string};

export function ChatBooking({locale, hint, onFinish}: {locale: Locale; hint: BookingChatHint; onFinish: () => void}) {
  const ar = locale === 'ar';
  const c = bookingCopy(locale);
  const titleId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const form = useBookingDetails();
  const [step, setStep] = useState<Step>('options');
  const [config, setConfig] = useState<Config>();
  const [configFailed, setConfigFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [service, setService] = useState('');
  const [format, setFormat] = useState<'ONLINE' | 'IN_PERSON' | ''>('');
  const [duration, setDuration] = useState(30);
  const [date, setDate] = useState('');
  const [slot, setSlot] = useState('');
  const [refreshSlots, setRefreshSlots] = useState(0);
  const [details, setDetails] = useState<BookingClientDetails>();
  const [receipt, setReceipt] = useState<Receipt>();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [unverified, setUnverified] = useState(false);
  const attempt = useRef<CreateBooking | undefined>(undefined);
  const inFlight = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    void bookingFetch<Config>('booking/config', undefined, undefined, AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]))
      .then(response => {
        if (controller.signal.aborted) return;
        setConfig(response);
        if (!response.enabled || !response.schedule) return;
        const rules = response.schedule;
        const selectedService = hint.serviceSlug && rules.serviceSlugs.includes(hint.serviceSlug) ? hint.serviceSlug : rules.serviceSlugs.length === 1 ? rules.serviceSlugs[0] ?? '' : '';
        const onsite = rules.inPersonEnabled && Boolean(rules.officeAddressAr && rules.officeAddressEn);
        const selectedFormat = hint.meetingType === 'ONLINE' && rules.onlineEnabled ? 'ONLINE'
          : hint.meetingType === 'IN_PERSON' && onsite ? 'IN_PERSON'
            : rules.onlineEnabled && !onsite ? 'ONLINE' : onsite && !rules.onlineEnabled ? 'IN_PERSON' : '';
        setService(selectedService);
        setFormat(selectedFormat);
        setDuration(bookingDurations.find(value => value === rules.durationMinutes) ?? bookingDurations[0]);
        setDate(bookingChatDate(hint.date, rules.timezone, rules.lookaheadDays));
        if (selectedService && selectedFormat) setStep('slots');
      }).catch(() => { if (!controller.signal.aborted) setConfigFailed(true); });
    return () => controller.abort();
  }, [hint, reload]);

  useEffect(() => { heading.current?.focus(); }, [step]);

  const rules = config?.schedule;
  const serviceName = services.find(item => item.slug === service)?.[locale];
  const fallback = chatNavigation(locale).booking;
  const manage = bookingManagementLink(locale);

  function go(next: Step) {
    setError('');
    setStep(next);
  }

  function cancel() {
    if (inFlight.current || attempt.current) return;
    form.reset();
    setDetails(undefined);
    go('cancelled');
    onFinish();
  }

  async function confirm() {
    if (inFlight.current || !details || !rules || !format || !slot) return;
    inFlight.current = true;
    setPending(true);
    setError('');
    const body = attempt.current ?? {...details, idempotencyKey: crypto.randomUUID(), serviceSlug: service,
      meetingType: format, durationMinutes: duration, startsAt: slot, locale};
    const retrying = Boolean(attempt.current);
    attempt.current = body;
    try {
      const {booking, token, notification} = await bookingFetch<{booking: BookingDetail; token: string; notification: string}>(
        'booking/create', body, undefined, AbortSignal.timeout(12_000));
      const access = manageInput.safeParse({id: booking.id, token});
      if (access.success) rememberBookingAccess(access.data);
      const accessHref = access.success ? managementLink(locale, access.data.id, access.data.token) : manage.href;
      setReceipt({reference: booking.reference, status: booking.status, startsAt: booking.startsAt,
        timezone: booking.timezone, meetingType: booking.meetingType, emailStatus: notification, accessHref});
      attempt.current = undefined;
      setUnverified(false);
      setDetails(undefined);
      form.reset();
      go('done');
      onFinish();
    } catch (failure) {
      const status = failure instanceof BookingError ? failure.status : undefined;
      if (!retrying && status === 409) {
        attempt.current = undefined;
        setSlot('');
        setRefreshSlots(count => count + 1);
        setError(c.conflict);
        setStep('slots');
      } else if (!retrying && (status === 400 || status === 403 || status === 429)) {
        attempt.current = undefined;
        setError(status === 400 ? c.invalid : status === 403 ? c.unavailable
          : ar ? 'طلبات الحجز كتير دلوقتي. استنى شوية وجرّب تاني.' : 'Too many booking requests. Wait a moment and try again.');
      } else {
        setUnverified(true);
        setError(ar ? 'لسه بنتأكد من نتيجة الطلب. جرّب التحقق تاني بنفس البيانات أو راجع صفحة موعدي.'
          : 'We haven’t verified the result yet. Try again with the same details or check the appointment page.');
      }
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  if (step === 'cancelled') return <h3 ref={heading} tabIndex={-1} role="status">{ar ? 'اتقفل الحجز.' : 'Booking form closed.'}</h3>;
  const title = step === 'options' ? ar ? 'احجز مع مورا' : 'Book with Mora'
    : step === 'slots' ? c.choose : step === 'details' ? c.details : step === 'review' ? c.review : c.saved;
  const currentStep = steps.indexOf(step);
  const stepLabels = ar ? ['الخدمة', 'الموعد', 'البيانات', 'المراجعة', 'التأكيد'] : ['Service', 'Time', 'Details', 'Review', 'Saved'];
  const closeLabel = ar ? 'اقفل خطوات الحجز' : 'Close booking form';
  const backIcon = ar ? 'alt-arrow-right-linear' : 'alt-arrow-left-linear';
  const nextIcon = ar ? 'alt-arrow-left-linear' : 'alt-arrow-right-linear';
  const meetingFormats = [
    ...(rules?.onlineEnabled ? [{value: 'ONLINE', label: c.ONLINE}] : []),
    ...(rules?.inPersonEnabled && rules.officeAddressAr && rules.officeAddressEn ? [{value: 'IN_PERSON', label: c.IN_PERSON}] : []),
  ];

  return <section className="mc-booking" aria-labelledby={titleId} aria-live="off" aria-busy={pending}>
    <div className="mc-booking-heading">
      <h3 id={titleId} ref={heading} tabIndex={-1}>{title}</h3>
      {step !== 'done' && !unverified && <IconButton name="close-linear" label={closeLabel} size={20} className="mc-booking-icon-button" disabled={pending} onClick={cancel}/>}
    </div>
    {config?.enabled && rules && <ol className="mc-booking-steps" aria-label={ar ? 'خطوات الحجز' : 'Booking steps'} role="list">
      {steps.map((item, index) => {
        const complete = index < currentStep || step === 'done';
        return <li key={item} aria-current={index === currentStep ? 'step' : undefined} data-complete={complete ? '' : undefined}>
          <span className="mc-booking-step-icon" aria-hidden="true"><AnimatedIcon name={stepIcons[item]} alternate={item === 'done' ? undefined : 'check-circle-linear'} active={complete} size={20}/></span>
          <span className="sr-only">{stepLabels[index]}</span>
        </li>;
      })}
    </ol>}
    <div className="mc-booking-stage" key={step} data-step={step}>
      {error && <p role="alert">{error}</p>}
      {rules?.isDemo && <p role="note">{c.demo}</p>}
      {!config && (configFailed ? <>
        <p role="alert">{c.error}</p>
        <button type="button" onClick={() => { setConfigFailed(false); setReload(value => value + 1); }}>{ar ? 'جرّب تاني' : 'Try again'}</button>
        <a className="mc-booking-action" href={fallback.href}>{fallback.label}</a>
      </> : <p role="status">{c.loading}</p>)}
      {config && (!config.enabled || !rules) && <>
        <p role="status">{c.unavailable}</p>
        <a className="mc-booking-action" href={fallback.href}>{fallback.label}</a>
      </>}
      {config?.enabled && rules && step === 'options' && <form className="mc-booking-fields" onSubmit={event => {
        event.preventDefault();
        if (service && format) { setSlot(''); go('slots'); }
      }}>
        <BookingSelect appearance="chat" icon="layers-linear" locale={locale} label={c.service} value={service} onChange={setService}
          placeholder={ar ? 'اختار الخدمة' : 'Choose a service'}
          options={services.filter(item => rules.serviceSlugs.includes(item.slug)).map(item => ({value: item.slug, label: item[locale]}))}/>
        <BookingSelect appearance="chat" icon="monitor-linear" locale={locale} label={c.format} value={format}
          onChange={value => setFormat(value === 'ONLINE' || value === 'IN_PERSON' ? value : '')}
          placeholder={ar ? 'اختار طريقة الاجتماع' : 'Choose a meeting format'} options={meetingFormats}/>
        <BookingSelect appearance="chat" icon="clock-circle-linear" locale={locale} label={ar ? 'مدة الاجتماع' : 'Meeting length'} value={String(duration)}
          onChange={value => setDuration(Number(value))}
          options={bookingDurations.map(value => ({value: String(value), label: `${value} ${ar ? 'دقيقة' : 'minutes'}`}))}/>
        <button type="submit" disabled={!service || !format}>{c.next}<SolarIcon name={nextIcon}/></button>
      </form>}
      {rules && step === 'slots' && <>
        <p>{serviceName} · {bookingLabel(locale, format)} · {duration} {ar ? 'دقيقة' : 'minutes'}</p>
        <SlotPicker locale={locale} service={service} format={format} timezone={rules.timezone} durationMinutes={duration}
          initialDate={date} maxDate={addDays(businessDate(rules.timezone), rules.lookaheadDays)} onDateChange={setDate}
          value={slot} onChange={setSlot} refresh={refreshSlots}/>
        <div className="mc-booking-actions">
          <IconButton name={backIcon} label={c.back} size={20} className="mc-booking-icon-button" onClick={() => go('options')}/>
          <button type="button" disabled={!slot} onClick={() => go('details')}>{c.next}<SolarIcon name={nextIcon}/></button>
        </div>
      </>}
      {step === 'details' && <form className="mc-booking-fields" noValidate onSubmit={form.handleSubmit(values => { setDetails(values); go('review'); })}>
        <BookingClientFields locale={locale} form={form}/>
        <div className="mc-booking-actions">
          <IconButton name={backIcon} label={c.back} size={20} className="mc-booking-icon-button" onClick={() => go('slots')}/>
          <button type="submit">{c.review}<SolarIcon name="document-text-linear"/></button>
        </div>
      </form>}
      {rules && step === 'review' && details && <>
        <p>{serviceName} · {bookingLabel(locale, format)} · {duration} {ar ? 'دقيقة' : 'minutes'}</p>
        <p>{appointmentDate(slot, locale, rules.timezone)} · <bdi>{rules.timezone}</bdi></p>
        {format === 'IN_PERSON' && <p>{ar ? rules.officeAddressAr : rules.officeAddressEn}</p>}
        <p>{details.clientName} · {details.clientTitle} · {details.company}</p>
        <p><bdi>{details.email}</bdi> · <bdi>{details.phone}</bdi></p>
        {details.notes && <p>{details.notes}</p>}
        <div className="mc-booking-actions">
          {!unverified && <IconButton name={backIcon} label={c.back} size={20} className="mc-booking-icon-button" disabled={pending} onClick={() => go('details')}/>}
          <button type="button" disabled={pending} onClick={() => void confirm()}>
            {pending ? c.loading : unverified ? ar ? 'تحقّق من الطلب تاني' : 'Retry confirmation' : c.confirm}
            <SolarIcon name={pending || unverified ? 'clock-circle-linear' : 'check-circle-linear'}/>
          </button>
        </div>
        {unverified && <a className="mc-booking-action" href={manage.href}>{manage.label}</a>}
      </>}
      {receipt && step === 'done' && <div role="status">
        <p>{bookingLabel(locale, receipt.status)} · {bookingLabel(locale, receipt.meetingType)}</p>
        <p>{appointmentDate(receipt.startsAt, locale, receipt.timezone)} · <bdi>{receipt.timezone}</bdi></p>
        <p>{c.reference} <bdi>{receipt.reference}</bdi></p>
        <p>{bookingDeliveryCopy(locale, receipt.emailStatus ? [{kind: 'BOOKING_CREATED:EMAIL', status: receipt.emailStatus}] : [])}</p>
        <a className="mc-booking-action" href={receipt.accessHref} rel="noreferrer">{manage.label}</a>
      </div>}
    </div>
  </section>;
}
