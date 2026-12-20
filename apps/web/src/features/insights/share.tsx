'use client';

import { useState } from 'react';
import type { Locale } from '@amc/shared';
import { SolarIcon } from '@/components/ui/solar-icon';
import styles from './article.module.css';

export function ShareArticle({ locale, title }: { locale: Locale; title: string }) {
  const ar = locale === 'ar';
  const [feedback, setFeedback] = useState('');
  const [manualUrl, setManualUrl] = useState('');

  async function share(copy: boolean) {
    const url = window.location.origin + window.location.pathname;
    setFeedback('');
    setManualUrl('');
    try {
      if (!copy && navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setFeedback(ar ? 'تم نسخ الرابط' : 'Link copied');
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      setManualUrl(url);
      setFeedback(ar ? 'انسخ الرابط من الحقل' : 'Copy the link from the field');
    }
  }

  return (
    <div className={styles.share}>
      <button type="button" onClick={() => void share(false)}>
        <SolarIcon name="plain-linear" />{ar ? 'مشاركة' : 'Share'}
      </button>
      <button type="button" onClick={() => void share(true)}>
        <SolarIcon name="link-round-linear" />{ar ? 'نسخ الرابط' : 'Copy link'}
      </button>
      <span role="status">{feedback}</span>
      {manualUrl && <input dir="ltr" aria-label={ar ? 'رابط المقال' : 'Article URL'} readOnly value={manualUrl} onFocus={e => e.target.select()} />}
    </div>
  );
}
