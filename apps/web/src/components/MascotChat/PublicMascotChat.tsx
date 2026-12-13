'use client';

import dynamic from 'next/dynamic';
import {useCallback, useEffect, useRef, useState} from 'react';
import {chatbotSettingsInput, type Locale} from '@amc/shared';
import {CHAT_BODY_LIMIT, CHAT_HISTORY_LIMIT, chatNavigation, chatReplySchema, hasPrivateBookingLink, isPersonalBookingQuestion, type ChatHistoryItem, type ServiceSlug} from '@amc/shared/chat';
import {replyAboutAppointment} from '../../features/booking/appointment-chat';
import {parseBookingLink} from '../../features/booking/booking-access';
import {bookingChatHint} from '../../features/booking/booking-chat-intent';

const MascotChat = dynamic(() => import('./MascotChat').then(module => module.MascotChat));
const ChatBooking = dynamic(() => import('../../features/booking/chat-booking').then(module => module.ChatBooking));
const ChatAppointmentStatus = dynamic(() => import('../../features/booking/chat-appointment-status').then(module => module.ChatAppointmentStatus));

class ChatReplyError extends Error {
  constructor(
    readonly rateLimited: boolean,
    readonly retryAfterSeconds?: number,
    readonly dailyLimit = false,
  ) {
    super('Mora’s reply is unavailable');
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

  return enabled ? <MoraChat key={locale} locale={locale} onDisabled={hideChat}/> : null;
}

function MoraChat({locale, onDisabled}: {locale: Locale; onDisabled: () => void}) {
  const ar = locale === 'ar';
  const bookingEnabled = process.env.NEXT_PUBLIC_BOB_IN_CHAT_BOOKING === 'true';
  const [bookingActive, setBookingActive] = useState(false);
  const topic = useRef<ServiceSlug | undefined>(undefined);
  const bookingLabel = ar ? 'حجز اجتماع' : 'Book a meeting';
  const statusLabel = ar ? 'حالة حجزي' : 'My booking status';
  const startBooking = useCallback(() => setBookingActive(true), []);
  const finishBooking = useCallback(() => setBookingActive(false), []);
  const getLocalReply = useCallback((message: string) => {
    if (!bookingEnabled) return undefined;
    const pasted = hasPrivateBookingLink(message);
    if (pasted || isPersonalBookingQuestion(message)) {
      const access = pasted && typeof window !== 'undefined' ? parseBookingLink(message, window.location.origin) : null;
      return {text: '', content: <ChatAppointmentStatus locale={locale} pastedAccess={access} useLink={pasted} onFinish={finishBooking}/>, onStart: startBooking};
    }
    const hint = bookingChatHint(message);
    if (!hint) return undefined;
    return {
      text: '',
      content: <ChatBooking locale={locale} hint={hint} onFinish={finishBooking}/>,
      onStart: startBooking,
    };
  }, [bookingEnabled, finishBooking, locale, startBooking]);
  const formatUserText = useCallback((text: string) => {
    if (hasPrivateBookingLink(text)) return ar ? 'رابط حجز خاص' : 'Private booking link';
    if (bookingEnabled && isPersonalBookingQuestion(text)) return statusLabel;
    return bookingEnabled && bookingChatHint(text) ? bookingLabel : text;
  }, [ar, bookingEnabled, bookingLabel, statusLabel]);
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
      ? ar ? 'وصلنا لحد رسائل مورا لليوم. تقدر تكمل من الروابط.' : 'Mora has reached today’s message limit. You can continue using these links.'
      : ar ? 'الرسائل اتبعت بسرعة. استنى شوية أو كمل من الروابط.' : 'Messages were sent too quickly. Wait a moment or continue using these links.';
    return {
      text: rateLimit
        ? rateLimitText
        : ar ? 'مورا مش قادرة ترد دلوقتي. جرّب تاني أو استخدم أحد الروابط.' : 'Mora can’t reply right now. Try again or use one of these links.',
      links: Object.values(chatNavigation(locale)),
      retryAfterSeconds: rateLimit?.retryAfterSeconds,
    };
  }, [ar, locale]);

  return (
    <MascotChat
      botName={ar ? 'مورا' : 'Mora'}
      dir={ar ? 'rtl' : 'ltr'}
      side={ar ? 'left' : 'right'}
      greeting={ar
        ? bookingEnabled ? 'أهلًا، أنا مورا! اسألني عن خدمات المراد أو احجز اجتماع معايا هنا.' : 'أهلًا، أنا مورا! اسألني عن خدمات المراد أو خطوات الشغل، أو افتح صفحة الحجز.'
        : bookingEnabled ? 'Hi, I’m Mora! Ask about ALMORAD’s services or book a meeting here.' : 'Hi, I’m Mora! Ask about ALMORAD’s services, how they work, or how to book a meeting.'}
      teaser={ar ? 'أهلًا، أنا مورا! محتاج مساعدة؟' : 'Hi, I’m Mora! Need help?'}
      placeholder={ar ? 'اكتب رسالتك لمورا…' : 'Message Mora…'}
      chips={ar ? ['خدمات المراد AMC', bookingLabel, statusLabel, 'تواصل معنا', 'وريني حركة'] : ['Our 11 services', bookingLabel, statusLabel, 'Contact & office', 'Show me a move']}
      labels={{
        statusOnline: ar ? 'مساعد المراد AMC' : 'ALMORAD AMC assistant',
        statusThinking: ar ? 'مورا بتحضّر الرد…' : 'Mora is preparing a reply…',
        statusWaiting: ar ? 'مورا لسه بتحضّر الرد…' : 'Mora is still working on your reply…',
      }}
      getErrorReply={errorReply}
      getLocalReply={getLocalReply}
      composerPaused={bookingActive}
      formatUserText={formatUserText}
      onSend={handleSend}
    />
  );
}
