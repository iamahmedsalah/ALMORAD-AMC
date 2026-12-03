'use client';

import dynamic from 'next/dynamic';
import {useCallback, useEffect, useRef, useState} from 'react';
import {chatbotSettingsInput, type Locale} from '@amc/shared';
import type {ServiceSlug} from './chat-resources';
import type {ChatHistoryItem} from './MascotChat';

const MascotChat = dynamic(() => import('./MascotChat').then(module => module.MascotChat));

export function PublicMascotChat({locale}: {locale: Locale}) {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const lifecycle = new AbortController();
    let checking = false;
    async function refresh() {
      if (checking || document.hidden) return;
      checking = true;
      try {
        const response = await fetch('/api/chatbot/status', {
          cache: 'no-store', credentials: 'omit', signal: AbortSignal.any([lifecycle.signal, AbortSignal.timeout(5000)]),
        });
        if (!response.ok) throw new Error('Chat status unavailable');
        const {enabled} = chatbotSettingsInput.parse(await response.json());
        if (!lifecycle.signal.aborted) setEnabled(enabled);
      } catch {
        if (!lifecycle.signal.aborted) setEnabled(false);
      } finally {
        checking = false;
      }
    }
    void refresh();
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      lifecycle.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  return enabled ? <BobChat key={locale} locale={locale}/> : null;
}

export function BobChat({locale}: {locale: Locale}) {
  const ar = locale === 'ar';
  const topic = useRef<ServiceSlug | undefined>(undefined);
  const handleSend = useCallback(async (text: string, history: ChatHistoryItem[]) => {
    const {buildLocalBotReply} = await import('./local-chat');
    const reply = buildLocalBotReply(text, locale, topic.current, history);
    topic.current = reply.topic;
    return reply;
  }, [locale]);

  return (
    <MascotChat
      botName={ar ? 'بوب' : 'Bob'}
      dir={ar ? 'rtl' : 'ltr'}
      side={ar ? 'left' : 'right'}
      greeting={ar ? 'أهلًا، أنا بوب! اسألني عن خدمات المراد أو خطوات الشغل، أو افتح صفحة الحجز.' : 'Hi, I’m Bob! Ask about ALMORAD’s services, how they work, or how to book a meeting.'}
      teaser={ar ? 'أهلًا، أنا بوب! محتاج مساعدة؟' : 'Hi, I’m Bob! Need help?'}
      placeholder={ar ? 'اكتب رسالتك لبوب…' : 'Message Bob…'}
      chips={ar ? ['خدمات المراد AMC', 'حجز اجتماع', 'تواصل معنا'] : ['Our 11 services', 'Book a meeting', 'Contact & office']}
      labels={{statusOnline: ar ? 'مساعد المراد AMC' : 'ALMORAD AMC assistant'}}
      onSend={handleSend}
    />
  );
}
