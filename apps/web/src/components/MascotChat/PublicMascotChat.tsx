'use client';

import dynamic from 'next/dynamic';
import {useCallback, useEffect, useRef, useState} from 'react';
import {chatbotSettingsInput, type Locale} from '@amc/shared';
import {CHAT_BODY_LIMIT, CHAT_HISTORY_LIMIT, chatNavigation, chatReplySchema, type ChatHistoryItem, type ServiceSlug} from '@amc/shared/chat';

const MascotChat = dynamic(() => import('./MascotChat').then(module => module.MascotChat));

class ChatReplyError extends Error {
  constructor(readonly rateLimited: boolean) {
    super('Bob’s reply is unavailable');
  }
}

export function PublicMascotChat({locale}: {locale: Locale}) {
  const [enabled, setEnabled] = useState(false);
  const epoch = useRef(0);
  const hideChat = useCallback(() => {
    epoch.current += 1;
    setEnabled(false);
  }, []);

  useEffect(() => {
    const lifecycle = new AbortController();
    let checking = false;
    async function refresh() {
      if (checking || document.hidden) return;
      checking = true;
      const version = epoch.current;
      try {
        const response = await fetch('/api/chatbot/status', {
          cache: 'no-store', credentials: 'omit', signal: AbortSignal.any([lifecycle.signal, AbortSignal.timeout(5000)]),
        });
        if (!response.ok) throw new Error('Chat status unavailable');
        const {enabled} = chatbotSettingsInput.parse(await response.json());
        if (!lifecycle.signal.aborted && version === epoch.current) setEnabled(enabled);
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

  return enabled ? <BobChat key={locale} locale={locale} onDisabled={hideChat}/> : null;
}

function BobChat({locale, onDisabled}: {locale: Locale; onDisabled: () => void}) {
  const ar = locale === 'ar';
  const topic = useRef<ServiceSlug | undefined>(undefined);
  const handleSend = useCallback(async (message: string, history: ChatHistoryItem[], signal: AbortSignal) => {
    const input = {locale, message, history: history.slice(-CHAT_HISTORY_LIMIT), topic: topic.current};
    const encoder = new TextEncoder();
    let body = JSON.stringify(input);
    while (encoder.encode(body).byteLength > CHAT_BODY_LIMIT && input.history.length) {
      input.history.shift();
      body = JSON.stringify(input);
    }
    const response = await fetch('/api/chatbot/reply', {
      method: 'POST', headers: {'Content-Type': 'application/json'}, body,
      cache: 'no-store', credentials: 'omit',
      signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
    });
    if (!response.ok) {
      if (response.status === 403 && (await response.json().catch(() => null))?.code === 'CHAT_DISABLED') onDisabled();
      throw new ChatReplyError(response.status === 429);
    }
    const reply = chatReplySchema.parse(await response.json());
    topic.current = reply.topic ?? topic.current;
    return reply;
  }, [locale, onDisabled]);

  const errorReply = useCallback((error: unknown) => {
    const rateLimited = error instanceof ChatReplyError && error.rateLimited;
    return {
      text: rateLimited
        ? ar ? 'وصلنا لحد الرسائل المتاحة دلوقتي. جرّب بعد شوية أو كمل من أحد الروابط.' : 'The chat limit has been reached. Try again later or use one of these links.'
        : ar ? 'بوب مش قادر يرد دلوقتي. جرّب تاني أو استخدم أحد الروابط.' : 'Bob can’t reply right now. Try again or use one of these links.',
      links: Object.values(chatNavigation(locale)),
    };
  }, [ar, locale]);

  return (
    <MascotChat
      botName={ar ? 'بوب' : 'Bob'}
      dir={ar ? 'rtl' : 'ltr'}
      side={ar ? 'left' : 'right'}
      greeting={ar ? 'أهلًا، أنا بوب! اسألني عن خدمات المراد أو خطوات الشغل، أو افتح صفحة الحجز.' : 'Hi, I’m Bob! Ask about ALMORAD’s services, how they work, or how to book a meeting.'}
      teaser={ar ? 'أهلًا، أنا بوب! محتاج مساعدة؟' : 'Hi, I’m Bob! Need help?'}
      placeholder={ar ? 'اكتب رسالتك لبوب…' : 'Message Bob…'}
      chips={ar ? ['خدمات المراد AMC', 'حجز اجتماع', 'تواصل معنا'] : ['Our 11 services', 'Book a meeting', 'Contact & office']}
      labels={{
        statusOnline: ar ? 'مساعد المراد AMC' : 'ALMORAD AMC assistant',
        statusThinking: ar ? 'بوب بيحضّر الرد…' : 'Bob is preparing a reply…',
        typingAriaLabel: ar ? 'بوب بيحضّر الرد…' : 'Bob is preparing a reply…',
      }}
      getErrorReply={errorReply}
      onSend={handleSend}
    />
  );
}
