'use client';
import { useId } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {SolarIcon, type SolarName} from '@/components/ui/solar-icon';

export function BookingSelect({ label, value, onChange, options, locale, description, placeholder, appearance, icon }: {
  label: string; value: string; onChange: (value: string) => void; locale: string;
  options: { value: string; label: string; disabled?: boolean }[]; description?: string;
  placeholder?: string; appearance?: 'chat'; icon?: SolarName;
}) {
  const id = useId();
  const chat = appearance === 'chat';
  const selected = !placeholder && value === '' ? '__amc_empty_option__' : value;
  return <div className="booking-select-field">
    <label id={`${id}-label`} htmlFor={id} className={chat && icon ? 'sr-only' : undefined}>{label}</label>
    <Select value={selected} onValueChange={next=>onChange(next==='__amc_empty_option__'?'':next)} dir={locale === 'ar' ? 'rtl' : 'ltr'}>
      <SelectTrigger id={id} aria-labelledby={`${id}-label`} aria-describedby={description ? `${id}-description` : undefined}>
        {chat && icon ? <span className="mc-booking-select-value"><SolarIcon name={icon}/><SelectValue placeholder={placeholder}/></span> : <SelectValue placeholder={placeholder}/>}
      </SelectTrigger>
      <SelectContent className={chat ? 'mc-booking-menu' : undefined} lang={locale} scrollIndicators={!chat}>{options.map(option => <SelectItem key={option.value} value={option.value===''?'__amc_empty_option__':option.value} disabled={option.disabled}>{option.label}</SelectItem>)}</SelectContent>
    </Select>
    {description && <p id={`${id}-description`} className="booking-format-note">{description}</p>}
  </div>;
}
