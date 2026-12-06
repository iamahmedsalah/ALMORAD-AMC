'use client';

import dynamic from 'next/dynamic';
import {useCallback, useEffect, useRef, useState} from 'react';
import {chatbotSettingsInput, type Locale} from '@amc/shared';
import {CHAT_BODY_LIMIT, CHAT_HISTORY_LIMIT, chatNavigation, chatReplySchema, hasPrivateBookingLink, isPersonalBookingQuestion, type ChatHistoryItem, type ServiceSlug} from '@amc/shared/chat';
import {replyAboutAppointment} from '../../features/booking/appointment-chat';

const MascotChat = dynamic(() => import('./MascotChat').then(module => module.MascotChat));

class ChatReplyError extends Error {
  constructor(
    readonly rateLimited: boolean,
    readonly retryAfterSeconds?: number,
    readonly dailyLimit = false,
  ) {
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
  const formatUserText = useCallback((text: string) => hasPrivateBookingLink(text)
    ? ar ? 'رابط حجز خاص' : 'Private booking link'
    : text, [ar]);
  const handleSend = useCallback(async (message: string, history: ChatHistoryItem[], signal: AbortSignal) => {
    const pastedLink = hasPrivateBookingLink(message);
    if (pastedLink || isPersonalBookingQuestion(message)) {
      return {...await replyAboutAppointment(locale, pastedLink, signal), excludeFromHistory: true};
    }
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
      const details = await response.json().catch(() => null);
      if (response.status === 403 && details?.code === 'CHAT_DISABLED') onDisabled();
      if (response.status === 429) {
        const retryAfter = Number(response.headers.get('retry-after'));
        const seconds = Number.isSafeInteger(details?.retryAfterSeconds) && details.retryAfterSeconds > 0
          ? details.retryAfterSeconds
          : Number.isSafeInteger(retryAfter) && retryAfter > 0 ? retryAfter : 30;
        throw new ChatReplyError(true, Math.min(seconds, 86_400), details?.scope === 'daily');
      }
      throw new ChatReplyError(false);
    }
    const reply = chatReplySchema.parse(await response.json());
    topic.current = reply.topic ?? topic.current;
    return reply;
  }, [locale, onDisabled]);

  const errorReply = useCallback((error: unknown) => {
    const rateLimit = error instanceof ChatReplyError && error.rateLimited ? error : undefined;
    const rateLimitText = rateLimit?.dailyLimit
      ? ar ? 'وصلنا لحد رسائل بوب لليوم. تقدر تكمل من الروابط.' : 'Bob has reached today’s message limit. You can continue using these links.'
      : ar ? 'الرسائل اتبعت بسرعة. استنى شوية أو كمل من الروابط.' : 'Messages were sent too quickly. Wait a moment or continue using these links.';
    return {
      text: rateLimit
        ? rateLimitText
        : ar ? 'بوب مش قادر يرد دلوقتي. جرّب تاني أو استخدم أحد الروابط.' : 'Bob can’t reply right now. Try again or use one of these links.',
      links: Object.values(chatNavigation(locale)),
      retryAfterSeconds: rateLimit?.retryAfterSeconds,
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
      chips={ar ? ['خدمات المراد AMC', 'حجز اجتماع', 'حالة حجزي', 'تواصل معنا', 'وريني حركة'] : ['Our 11 services', 'Book a meeting', 'My booking status', 'Contact & office', 'Show me a move']}
      labels={{
        statusOnline: ar ? 'مساعد المراد AMC' : 'ALMORAD AMC assistant',
        statusThinking: ar ? 'بوب بيحضّر الرد…' : 'Bob is preparing a reply…',
        statusWaiting: ar ? 'بوب لسه بيحضّر الرد…' : 'Bob is still working on your reply…',
      }}
      getErrorReply={errorReply}
      formatUserText={formatUserText}
      onSend={handleSend}
    />
  );
}
