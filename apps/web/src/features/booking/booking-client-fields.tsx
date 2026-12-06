'use client';

import {Controller, useForm, type UseFormReturn} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {createBookingInput, type Locale} from '@amc/shared';
import type {z} from 'zod';
import {Switch} from '@/components/ui/switch';
import {bookingCopy} from './copy';

const detailsSchema = createBookingInput.pick({clientName: true, clientTitle: true, email: true, phone: true, company: true, notes: true, consent: true});
export type BookingClientDetails = z.output<typeof detailsSchema>;
type DetailsForm = UseFormReturn<z.input<typeof detailsSchema>, unknown, BookingClientDetails>;

export function useBookingDetails(): DetailsForm {
  return useForm({resolver: zodResolver(detailsSchema), mode: 'onTouched', defaultValues: {
    clientName: '', clientTitle: '', email: '', phone: '', company: '', notes: '',
  }});
}

const fields = [
  {name: 'clientName', label: 'name', autoComplete: 'name', maxLength: 120},
  {name: 'clientTitle', label: 'clientTitle', autoComplete: 'organization-title', maxLength: 120},
  {name: 'company', label: 'company', autoComplete: 'organization', maxLength: 120},
  {name: 'email', label: 'email', autoComplete: 'email', maxLength: 254},
  {name: 'phone', label: 'phone', autoComplete: 'tel', maxLength: 40},
] as const;

export function BookingClientFields({locale, form, disabled}: {locale: Locale; form: DetailsForm; disabled?: boolean}) {
  const c = bookingCopy(locale);
  const {register, control, formState: {errors}} = form;
  return <>
    {fields.map(({name, label, autoComplete, maxLength}) => {
      const contact = name === 'email' || name === 'phone';
      return <label key={name}>{c[label]}
        <input {...register(name)} type={contact ? autoComplete : 'text'} autoComplete={autoComplete} dir={contact ? 'ltr' : undefined}
          minLength={contact ? undefined : 2} maxLength={maxLength} required disabled={disabled} aria-invalid={Boolean(errors[name])}/>
        {errors[name] && <span role="alert">{c.invalid}</span>}
      </label>;
    })}
    <label>{c.notes}
      <textarea {...register('notes')} maxLength={1500} disabled={disabled} aria-invalid={Boolean(errors.notes)}/>
      {errors.notes && <span role="alert">{c.invalid}</span>}
    </label>
    <label className="booking-check">
      <Controller name="consent" control={control} render={({field}) => <Switch checked={Boolean(field.value)} onCheckedChange={field.onChange} disabled={disabled}/>}/>
      <span>{c.consent}</span>{errors.consent && <span role="alert">{c.invalid}</span>}
    </label>
  </>;
}
