'use client';

import {useEffect, useId, useState} from 'react';
import {chatbotSettingsInput, type Locale} from '@amc/shared';
import {SolarIcon} from '@/components/ui/solar-icon';
import {Switch} from '@/components/ui/switch';
import {bookingFetch} from './helpers';

const endpoint = 'staff/chatbot-settings';

export function ChatbotSettings({locale, csrfToken}: {locale: Locale; csrfToken: string}) {
  const ar = locale === 'ar';
  const id = useId();
  const [enabled, setEnabled] = useState<boolean>();
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<'saved' | 'error'>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void bookingFetch<unknown>(endpoint).then(value => {
      const {enabled} = chatbotSettingsInput.parse(value);
      if (active) setEnabled(enabled);
    }).catch(() => {if (active) setFeedback('error');});
    return () => {active = false;};
  }, [attempt]);

  async function save(next: boolean) {
    setPending(true);
    setFeedback(undefined);
    try {
      const result = chatbotSettingsInput.parse(await bookingFetch<unknown>(endpoint, {enabled: next}, csrfToken));
      setEnabled(result.enabled);
      setFeedback('saved');
    } catch {
      setFeedback('error');
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="staff-panel" aria-busy={pending || (enabled === undefined && !feedback)}>
      <h2 className="dash-card-heading"><SolarIcon name="chat-round-line-linear"/>{ar ? 'شات مورا' : 'Mora chatbot'}</h2>
      <p id={id} className="staff-note">{ar ? 'تحكّم في ظهور مورا لزوار الموقع. الصفحات المفتوحة تتحدّث خلال دقيقة.' : 'Control whether visitors can see Mora. Open pages update within a minute.'}</p>
      {enabled !== undefined && (
        <label className="booking-check">
          <Switch checked={enabled} disabled={pending} aria-describedby={id} onCheckedChange={next => void save(next)}/>
          <span>{ar ? 'إظهار شات مورا على الموقع' : 'Show Mora on the public website'}</span>
        </label>
      )}
      {(pending || (enabled === undefined && !feedback)) && <p role="status">{pending ? (ar ? 'جارٍ الحفظ…' : 'Saving…') : (ar ? 'جارٍ تحميل إعداد الشات…' : 'Loading chat settings…')}</p>}
      {feedback === 'saved' && <p role="status">{ar ? 'تم حفظ إعداد الشات.' : 'Chat setting saved.'}</p>}
      {feedback === 'error' && <p role="alert" className="staff-alert">{enabled === undefined ? (ar ? 'تعذّر تحميل إعداد الشات.' : 'Could not load the chat setting.') : (ar ? 'تعذّر حفظ إعداد الشات. حاول مرة أخرى.' : 'Could not save the chat setting. Try again.')}</p>}
      {enabled === undefined && feedback === 'error' && <button type="button" onClick={() => {setFeedback(undefined); setAttempt(value => value + 1);}}>{ar ? 'إعادة المحاولة' : 'Retry'}</button>}
    </section>
  );
}
