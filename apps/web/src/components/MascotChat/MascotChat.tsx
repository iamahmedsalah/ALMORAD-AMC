'use client';

import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type ReactNode,
} from 'react';
import { MascotSvg } from './MascotSvg';
import {ChatAttachments} from './ChatAttachments';
import {SolarIcon} from '../ui/solar-icon';
import {mascotActionDurations, mascotActionReply, requestedMascotAction, type MascotAction} from './mascot-actions';
import {CHAT_HISTORY_LIMIT, CHAT_MESSAGE_LIMIT, type ChatHistoryItem, type ChatReply} from '@amc/shared/chat';
import './mascot-chat.css';
import './mascot-actions.css';

export type MascotState = 'idle' | 'listening' | 'typing' | 'thinking' | 'talking' | 'happy';
export type MascotThemeMode = 'auto' | 'light' | 'dark';
export type MascotVariant = 'orange' | 'cream' | 'navy';
type MascotReply = ChatReply & {excludeFromHistory?: boolean; content?: ReactNode};
type LocalReply = MascotReply & {onStart?: () => void};

export interface MascotChatLabels {
  dialogLabel?: string;
  openChatLabel?: string;
  closeChatLabel?: string;
  inputLabel?: string;
  sendLabel?: string;
  typingAriaLabel?: string;
  statusOnline?: string;
  statusThinking?: string;
  statusWaiting?: string;
  statusTalking?: string;
}

export interface MascotChatProps {
  botName?: string;
  side?: 'right' | 'left';
  dir?: 'rtl' | 'ltr';
  greeting?: string;
  teaser?: string;
  placeholder?: string;
  chips?: string[];
  theme?: MascotThemeMode;
  variants?: { light: MascotVariant; dark: MascotVariant };
  errorText?: string;
  formatUserText?: (text: string) => string;
  getLocalReply?: (text: string) => LocalReply | undefined;
  composerPaused?: boolean;
  getErrorReply?: (error: unknown) => ChatReply & {retryAfterSeconds?: number};
  labels?: MascotChatLabels;
  onSend: (text: string, history: ChatHistoryItem[], signal: AbortSignal) => Promise<string | MascotReply>;
}

export interface MascotChatHandle {
  open: () => Promise<void>;
  close: () => void;
  wave: () => void;
  jump: () => void;
  play: (action: MascotAction) => void;
  stop: () => void;
  setState: (state: MascotState) => void;
  setTheme: (theme: MascotThemeMode) => void;
  say: (text: string) => Promise<void>;
}

interface ChatMessage {
  id: string;
  role: 'bot' | 'user';
  text: string;
  reply?: MascotReply;
}

const DEFAULT_VARIANTS: { light: MascotVariant; dark: MascotVariant } = {
  light: 'navy',
  dark: 'orange',
};

const DEFAULT_AR_CHIPS = ['خدماتكم', 'حجز اجتماع', 'تواصل معنا'];
const SLOW_REPLY_MS = 2500;
const idleActions: readonly MascotAction[] = ['wave', 'wave2', 'walk', 'dance', 'stretch', 'peek', 'cheer', 'shrug'];

export function detectHostTheme(): 'light' | 'dark' {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return 'light';
  }
  const html = document.documentElement;
  const body = document.body;
  const attr = [html, body]
    .map((el) =>
      (
        el?.getAttribute('data-theme') ||
        el?.getAttribute('data-bs-theme') ||
        el?.getAttribute('data-color-mode') ||
        ''
      ).toLowerCase()
    )
    .join(' ');
  if (/dark/.test(attr)) return 'dark';
  if (/light/.test(attr)) return 'light';

  const cls = [html, body]
    .map((el) => String(el?.className || ''))
    .join(' ')
    .toLowerCase();
  if (/(^|[\s-_])dark/.test(cls)) return 'dark';
  if (/(^|[\s-_])light/.test(cls)) return 'light';

  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function subscribeHostTheme(onStoreChange: () => void): () => void {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return () => {};
  }
  const observer = new MutationObserver(onStoreChange);
  for (const el of [document.documentElement, document.body]) {
    if (el) {
      observer.observe(el, {
        attributes: true,
        attributeFilter: ['class', 'data-theme', 'data-bs-theme', 'data-color-mode'],
      });
    }
  }
  const media = window.matchMedia?.('(prefers-color-scheme: dark)');
  media?.addEventListener('change', onStoreChange);
  return () => {
    observer.disconnect();
    media?.removeEventListener('change', onStoreChange);
  };
}

function getServerThemeSnapshot(): 'light' | 'dark' {
  return 'light';
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );
}

export const MascotChat = forwardRef<MascotChatHandle, MascotChatProps>(function MascotChat(
  {
    side = 'right',
    dir,
    botName = dir === 'ltr' ? 'Mora' : 'مورا',
    greeting,
    teaser,
    placeholder,
    chips = DEFAULT_AR_CHIPS,
    theme = 'auto',
    variants = DEFAULT_VARIANTS,
    errorText,
    formatUserText,
    getLocalReply,
    composerPaused = false,
    getErrorReply,
    labels,
    onSend,
  },
  ref
) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const panelId = `mc-panel-${uid}`;
  const isEnglish = dir === 'ltr';

  const resolvedGreeting =
    greeting ??
    (isEnglish
      ? `Hi there! 👋 I'm ${botName}. How can I help you today?`
      : `أهلاً بك! 👋 أنا ${botName}، كيف أقدر أساعدك اليوم؟`);
  const resolvedTeaser =
    teaser ??
    (isEnglish ? `Hi, I'm ${botName}! Need help? 👋` : `أهلاً، أنا ${botName}! محتاج مساعدة؟ 👋`);
  const resolvedPlaceholder =
    placeholder ?? (isEnglish ? `Message ${botName}…` : `اكتب رسالتك لـ ${botName}…`);
  const resolvedErrorText =
    errorText ??
    (isEnglish
      ? 'Sorry, something went wrong. Please try again.'
      : 'عذراً، حصلت مشكلة بسيطة. حاول مرة تانية.');

  const copy = {
    dialogLabel: labels?.dialogLabel ?? (isEnglish ? `Chat with ${botName}` : `محادثة مع ${botName}`),
    openChatLabel:
      labels?.openChatLabel ?? (isEnglish ? `Chat with ${botName}` : `تحدث مع ${botName}`),
    closeChatLabel: labels?.closeChatLabel ?? (isEnglish ? 'Close chat' : 'إغلاق المحادثة'),
    inputLabel: labels?.inputLabel ?? (isEnglish ? 'Type your message' : 'اكتب رسالتك'),
    sendLabel: labels?.sendLabel ?? (isEnglish ? 'Send message' : 'إرسال'),
    statusOnline: labels?.statusOnline ?? (isEnglish ? 'Online now' : 'متصل الآن'),
    statusThinking: labels?.statusThinking ?? (isEnglish ? 'Thinking…' : 'يفكر…'),
    statusWaiting: labels?.statusWaiting ?? (isEnglish ? 'Still working on your reply…' : 'لسه بيحضّر الرد…'),
    statusTalking: labels?.statusTalking ?? (isEnglish ? 'Replying…' : 'يرد الآن…'),
  };

  const hostTheme = useSyncExternalStore(
    subscribeHostTheme,
    detectHostTheme,
    getServerThemeSnapshot
  );

  const [themeOverride, setThemeOverride] = useState<MascotThemeMode | null>(null);
  const effectiveMode = themeOverride ?? theme;
  const activeTheme: 'light' | 'dark' = effectiveMode === 'auto' ? hostTheme : effectiveMode;
  const activeVariant: MascotVariant = variants[activeTheme] ?? 'navy';

  const [state, setMascotState] = useState<MascotState>('idle');
  const [why, setWhy] = useState<'wait' | 'pause'>('wait');
  const [isOpen, setIsOpen] = useState(false);
  const [pendingReply, setPendingReply] = useState<'preparing' | 'waiting' | null>(null);
  const busy = pendingReply !== null;
  const [showTeaser, setShowTeaser] = useState(false);
  const [showChips, setShowChips] = useState(true);
  const [inputValue, setInputValue] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [failedTurn, setFailedTurn] = useState<{messageId: string; text: string}>();
  const [retryWindow, setRetryWindow] = useState<{until: number; seconds: number}>();
  const retryUntil = retryWindow?.until ?? 0;
  const coolingDown = retryUntil > 0;
  const [sendCount, setSendCount] = useState(0);

  const rootRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const logRef = useRef<HTMLDivElement>(null);

  const stateRef = useRef<MascotState>('idle');
  const isOpenRef = useRef(false);
  const busyRef = useRef(false);
  const greetedRef = useRef(false);
  const mountedRef = useRef(true);
  const msgCounterRef = useRef(0);
  const historyRef = useRef<ChatHistoryItem[]>([]);
  const requestRef = useRef<AbortController | null>(null);
  const typeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const teaserTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const teaserHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const happyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const focusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const actionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const applyState = useCallback((next: MascotState) => {
    stateRef.current = next;
    setMascotState(next);
    if (next !== 'idle' && svgRef.current) {
      svgRef.current.style.removeProperty('--px');
      svgRef.current.style.removeProperty('--py');
    }
  }, []);

  const scrollToBottom = useCallback(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, busy, scrollToBottom]);

  useEffect(() => {
    if (!busy) return;
    const root = rootRef.current;
    const request = requestRef.current;
    const syncVisibility = () => root?.toggleAttribute('data-tab-hidden', document.hidden);
    const timer = window.setTimeout(() => {
      if (requestRef.current === request) setPendingReply('waiting');
    }, SLOW_REPLY_MS);
    syncVisibility();
    document.addEventListener('visibilitychange', syncVisibility);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', syncVisibility);
      root?.removeAttribute('data-tab-hidden');
    };
  }, [busy, sendCount]);

  useEffect(() => {
    if (!retryUntil) return;
    let timer: number;
    const update = () => {
      const seconds = Math.max(0, Math.ceil((retryUntil - Date.now()) / 1_000));
      setRetryWindow(seconds > 0 ? {until: retryUntil, seconds} : undefined);
      if (seconds > 0) timer = window.setTimeout(update, seconds > 60 ? ((seconds - 1) % 60 + 1) * 1_000 : 1_000);
    };
    timer = window.setTimeout(update, 1_000);
    return () => window.clearTimeout(timer);
  }, [retryUntil]);

  const stop = useCallback(() => {
    if (actionTimerRef.current !== null) clearTimeout(actionTimerRef.current);
    actionTimerRef.current = null;
    rootRef.current?.removeAttribute('data-act');
  }, []);

  const play = useCallback((action: MascotAction) => {
    const root = rootRef.current;
    if (!root || document.hidden || prefersReducedMotion()) return;
    const repeating = root.dataset.act === action;
    stop();
    if (repeating) void root.offsetWidth;
    svgRef.current?.style.removeProperty('--px');
    svgRef.current?.style.removeProperty('--py');
    root.dataset.act = action;
    actionTimerRef.current = setTimeout(stop, mascotActionDurations[action]);
  }, [stop]);

  const wave = useCallback(() => play('wave'), [play]);
  const jump = useCallback(() => play('jump'), [play]);

  const speak = useCallback(
    (answer: string | MascotReply, animateReply = true) => {
      if (!mountedRef.current) return;
      const id = `bot-${++msgCounterRef.current}`;
      const reply = typeof answer === 'string' ? {text: answer} : answer;
      setMessages((prev) => [...prev, {id, role: 'bot', text: reply.text, reply}]);
      if (!animateReply || prefersReducedMotion()) {
        applyState(document.activeElement === inputRef.current ? 'listening' : 'idle');
        return id;
      }
      applyState('talking');
      if (happyTimerRef.current) clearTimeout(happyTimerRef.current);
      happyTimerRef.current = setTimeout(() => {
        if (!mountedRef.current || stateRef.current !== 'talking') return;
        const inputFocused =
          typeof document !== 'undefined' && document.activeElement === inputRef.current;
        applyState(inputFocused ? 'listening' : 'idle');
      }, 560);
      return id;
    },
    [applyState]
  );

  const open = useCallback(async () => {
    if (isOpenRef.current) return;
    isOpenRef.current = true;
    setIsOpen(true);
    if (teaserTimerRef.current) clearTimeout(teaserTimerRef.current);
    if (teaserHideTimerRef.current) clearTimeout(teaserHideTimerRef.current);
    teaserHideTimerRef.current = null;
    setShowTeaser(false);
    jump();

    focusTimerRef.current = setTimeout(() => {
      if (mountedRef.current && isOpenRef.current) {
        (inputRef.current ?? logRef.current)?.focus({ preventScroll: true });
      }
    }, prefersReducedMotion() ? 0 : 260);

    if (!greetedRef.current) {
      greetedRef.current = true;
      speak(resolvedGreeting);
    }
  }, [jump, resolvedGreeting, speak]);

  const close = useCallback(() => {
    if (!isOpenRef.current) return;
    isOpenRef.current = false;
    setIsOpen(false);
    if (focusTimerRef.current) clearTimeout(focusTimerRef.current);
    if (typeTimerRef.current) clearTimeout(typeTimerRef.current);
    if (!busyRef.current) {
      applyState('idle');
    }
    wave();
    launcherRef.current?.focus({ preventScroll: true });
  }, [applyState, wave]);

  const sendMessage = useCallback(
    async (rawText: string, replaceErrorId?: string) => {
      const trimmed = rawText.trim();
      if (!trimmed || busyRef.current || composerPaused) return;

      const action = replaceErrorId ? undefined : requestedMascotAction(trimmed);
      if (action) {
        setInputValue('');
        setShowChips(false);
        setSendCount(count => count + 1);
        if (typeTimerRef.current) clearTimeout(typeTimerRef.current);
        const id = `user-${++msgCounterRef.current}`;
        setMessages(previous => [...previous, {id, role: 'user', text: trimmed}]);
        speak(mascotActionReply(action, isEnglish ? 'en' : 'ar', prefersReducedMotion()), false);
        play(action);
        return;
      }
      const localReply = !replaceErrorId && getLocalReply?.(trimmed);
      if (localReply) {
        const {onStart, ...reply} = localReply;
        stop();
        if (typeTimerRef.current) clearTimeout(typeTimerRef.current);
        setInputValue('');
        setShowChips(false);
        setSendCount(count => count + 1);
        const id = `user-${++msgCounterRef.current}`;
        setMessages(previous => [...previous, {id, role: 'user', text: formatUserText?.(trimmed) ?? trimmed}]);
        onStart?.();
        speak(reply, false);
        return;
      }
      if (Date.now() < retryUntil) return;
      stop();

      busyRef.current = true;
      setPendingReply('preparing');
      setSendCount(count => count + 1);
      setFailedTurn(undefined);
      if (typeTimerRef.current) clearTimeout(typeTimerRef.current);
      if (!replaceErrorId) setInputValue('');
      setShowChips(false);

      const userMsgId = `user-${++msgCounterRef.current}`;
      const controller = new AbortController();
      requestRef.current = controller;

      setMessages((prev) => [
        ...prev.filter(message => message.id !== replaceErrorId),
        ...(!replaceErrorId ? [{id: userMsgId, role: 'user' as const, text: formatUserText?.(trimmed) ?? trimmed}] : []),
      ]);
      setWhy('wait');
      applyState('thinking');

      try {
        const answer = await onSend(trimmed, historyRef.current, controller.signal);
        if (controller.signal.aborted) return;
        speak(answer);
        if (typeof answer === 'string' || !answer.excludeFromHistory) {
          historyRef.current = [
            ...historyRef.current,
            {role: 'user' as const, content: trimmed},
            {role: 'assistant' as const, content: (typeof answer === 'string' ? answer : answer.text).slice(0, CHAT_MESSAGE_LIMIT)},
          ].slice(-CHAT_HISTORY_LIMIT);
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        const failure = getErrorReply?.(error);
        if (failure?.retryAfterSeconds) {
          const seconds = failure.retryAfterSeconds;
          setRetryWindow({until: Date.now() + seconds * 1_000, seconds});
        }
        const messageId = speak(failure ?? resolvedErrorText);
        if (messageId) setFailedTurn({messageId, text: trimmed});
      } finally {
        if (requestRef.current === controller) requestRef.current = null;
        if (mountedRef.current && !controller.signal.aborted) {
          busyRef.current = false;
          setPendingReply(null);
        }
      }
    },
    [applyState, composerPaused, formatUserText, getErrorReply, getLocalReply, isEnglish, onSend, play, resolvedErrorText, retryUntil, speak, stop]
  );

  useImperativeHandle(
    ref,
    () => ({
      open,
      close,
      wave,
      jump,
      play,
      stop,
      setState: applyState,
      setTheme: (nextTheme: MascotThemeMode) => setThemeOverride(nextTheme),
      say: async (text: string) => {
        await open();
        await speak(text);
      },
    }),
    [applyState, close, jump, open, play, speak, stop, wave]
  );

  // Ambient animations, pointer tracking, Escape handler & teaser lifecycle
  useEffect(() => {
    mountedRef.current = true;
    const root = rootRef.current;
    const svg = svgRef.current;
    const launcher = launcherRef.current;
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => {
      root?.toggleAttribute('data-motion-paused', document.hidden || motionPreference.matches);
      if (document.hidden || motionPreference.matches) {
        stop();
        svg?.classList.remove('blinking');
        svg?.style.removeProperty('--px');
        svg?.style.removeProperty('--py');
      }
    };
    syncMotion();
    document.addEventListener('visibilitychange', syncMotion);
    motionPreference.addEventListener('change', syncMotion);

    // Random natural blink loop
    let blinkTimeout: ReturnType<typeof setTimeout> | null = null;
    let blinkInner1: ReturnType<typeof setTimeout> | null = null;
    let blinkInner2: ReturnType<typeof setTimeout> | null = null;
    let blinkInner3: ReturnType<typeof setTimeout> | null = null;

    const scheduleBlink = () => {
      blinkTimeout = setTimeout(() => {
        if (!mountedRef.current) return;
        if (!document.hidden && !prefersReducedMotion() && !root?.dataset.act && svgRef.current) {
          svgRef.current.classList.add('blinking');
          blinkInner1 = setTimeout(() => {
            svgRef.current?.classList.remove('blinking');
          }, 130);
          if (Math.random() < 0.22) {
            blinkInner2 = setTimeout(() => {
              if (document.hidden || motionPreference.matches || root?.dataset.act) return;
              svgRef.current?.classList.add('blinking');
              blinkInner3 = setTimeout(() => {
                svgRef.current?.classList.remove('blinking');
              }, 120);
            }, 260);
          }
        }
        scheduleBlink();
      }, 2200 + Math.random() * 3200);
    };
    scheduleBlink();

    // Pointer eye tracking in idle state
    let rafId = 0;
    let lastEvent: PointerEvent | null = null;
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || document.hidden || motionPreference.matches) return;
      lastEvent = e;
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        if (stateRef.current !== 'idle' || root?.dataset.act || document.hidden || motionPreference.matches || !lastEvent || !svgRef.current) return;
        const rect = svgRef.current.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;
        const dx = lastEvent.clientX - (rect.left + rect.width * 0.5);
        const dy = lastEvent.clientY - (rect.top + rect.height * 0.35);
        const dist = Math.hypot(dx, dy) || 1;
        const factor = Math.min(1, dist / 280);
        svgRef.current.style.setProperty('--px', `${((dx / dist) * factor * 9).toFixed(1)}px`);
        svgRef.current.style.setProperty('--py', `${((dy / dist) * factor * 7).toFixed(1)}px`);
      });
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let idleTimer: ReturnType<typeof setTimeout>;
    let lastAction: MascotAction = 'wave2';
    const scheduleIdleAction = () => {
      idleTimer = setTimeout(() => {
        if (!document.hidden && !motionPreference.matches && !isOpenRef.current && stateRef.current === 'idle'
          && !root?.dataset.act && !launcher?.matches(':hover, :focus-visible') && teaserHideTimerRef.current === null) {
          const choices = idleActions.filter(action => action !== lastAction);
          lastAction = choices[Math.floor(Math.random() * choices.length)] ?? 'wave';
          play(lastAction);
        }
        scheduleIdleAction();
      }, 6500 + Math.random() * 3500);
    };
    scheduleIdleAction();

    // Teaser bubble after 3.5s (only if never opened and reduced-motion is off)
    if (!prefersReducedMotion()) {
      teaserTimerRef.current = setTimeout(() => {
        if (!mountedRef.current || isOpenRef.current || greetedRef.current || document.hidden || motionPreference.matches) return;
        setShowTeaser(true);
        play('wave2');
        teaserHideTimerRef.current = setTimeout(() => {
          teaserHideTimerRef.current = null;
          if (mountedRef.current) setShowTeaser(false);
        }, 7000);
      }, 3500);
    }

    // Escape closes chat and restores focus
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && isOpenRef.current && !(e.target instanceof Element && e.target.closest('dialog[open], [role="listbox"]'))) {
        e.stopPropagation();
        close();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      mountedRef.current = false;
      requestRef.current?.abort();
      document.removeEventListener('visibilitychange', syncMotion);
      motionPreference.removeEventListener('change', syncMotion);
      stop();
      if (blinkTimeout) clearTimeout(blinkTimeout);
      if (blinkInner1) clearTimeout(blinkInner1);
      if (blinkInner2) clearTimeout(blinkInner2);
      if (blinkInner3) clearTimeout(blinkInner3);
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      clearTimeout(idleTimer);
      window.removeEventListener('keydown', onKeyDown);
      if (teaserTimerRef.current) clearTimeout(teaserTimerRef.current);
      if (teaserHideTimerRef.current) clearTimeout(teaserHideTimerRef.current);
      if (typeTimerRef.current) clearTimeout(typeTimerRef.current);
      if (happyTimerRef.current) clearTimeout(happyTimerRef.current);
      if (focusTimerRef.current) clearTimeout(focusTimerRef.current);
    };
  }, [close, play, stop]);

  const handleInputChange = (nextVal: string) => {
    setInputValue(nextVal);
    if (busyRef.current) return;
    if (typeTimerRef.current) clearTimeout(typeTimerRef.current);

    if (!nextVal) {
      applyState('listening');
      return;
    }

    rootRef.current?.style.setProperty('--scan', Math.sin(nextVal.length * 1.7).toFixed(2));
    applyState('typing');

    typeTimerRef.current = setTimeout(() => {
      if (
        mountedRef.current &&
        !busyRef.current &&
        typeof document !== 'undefined' &&
        document.activeElement === inputRef.current &&
        inputRef.current?.value
      ) {
        setWhy('pause');
        applyState('thinking');
      }
    }, 1600);
  };

  const handleFormSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void sendMessage(inputValue);
    inputRef.current?.focus({preventScroll: true});
  };

  const statusText = state === 'talking' ? copy.statusTalking : copy.statusOnline;
  const waiting = pendingReply === 'waiting';
  let retryLabel = isEnglish ? 'Try again' : 'جرّب تاني';
  if (retryWindow) {
    const unit = retryWindow.seconds >= 3_600 ? 'hour' : retryWindow.seconds >= 60 ? 'minute' : 'second';
    const divisor = unit === 'hour' ? 3_600 : unit === 'minute' ? 60 : 1;
    const delay = Math.ceil(retryWindow.seconds / divisor).toLocaleString(isEnglish ? 'en' : 'ar-EG', {style:'unit', unit, unitDisplay:'short'});
    retryLabel = (isEnglish ? 'Try again in ' : 'جرّب بعد ') + delay;
  }

  return (
    <div
      ref={rootRef}
      className="mc"
      dir={dir}
      data-state={state}
      data-why={why}
      data-busy={busy}
      data-open={isOpen ? 'true' : 'false'}
      data-side={side}
      data-theme={activeTheme}
      data-variant={activeVariant}
    >
      <section
        className="mc-panel"
        id={panelId}
        role="dialog"
        aria-label={copy.dialogLabel}
        aria-hidden={!isOpen}
        inert={!isOpen}
      >
        <header className="mc-head">
          <div>
            <div className="mc-title">{botName}</div>
            <div className="mc-status">
              <i aria-hidden="true" />
              <span>{statusText}</span>
            </div>
          </div>
          <div className="mc-grow" />
          <button
            className="mc-close"
            type="button"
            aria-label={copy.closeChatLabel}
            title={copy.closeChatLabel}
            onClick={close}
          >
            <SolarIcon name="close-linear"/>
          </button>
        </header>

        <div ref={logRef} className="mc-log" role="log" aria-live="polite" aria-label={isEnglish ? 'Messages' : 'الرسائل'} tabIndex={0}>
          {messages.map((msg) => (
            <div key={msg.id} className={`mc-msg ${msg.role}`} data-content={msg.reply?.content ? '' : undefined}>
              {msg.text && <div className="mc-message-text" dir="auto">{msg.text}</div>}
              {msg.reply && <ChatAttachments reply={msg.reply} ar={!isEnglish}/>}
              {msg.reply?.content}
              {failedTurn?.messageId === msg.id && (
                <button className="mc-retry" type="button" disabled={busy || coolingDown || composerPaused}
                  onClick={() => {
                    inputRef.current?.focus({preventScroll: true});
                    void sendMessage(failedTurn.text, failedTurn.messageId);
                  }}>
                  <SolarIcon name={coolingDown ? 'clock-circle-linear' : 'refresh-linear'}/>
                  <span>{retryLabel}</span>
                </button>
              )}
            </div>
          ))}
        </div>

        {showChips && chips.length > 0 && (
          <div className="mc-chips">
            {chips.map((chip) => (
              <button
                key={chip}
                type="button"
                className="mc-chip"
                disabled={busy || composerPaused || (coolingDown && !requestedMascotAction(chip) && !getLocalReply?.(chip))}
                onClick={() => void sendMessage(chip)}
              >
                {chip}
              </button>
            ))}
          </div>
        )}

        <div className="mc-reply-status" role="status" aria-atomic="true">
          {pendingReply && (
            <div className="mc-reply-loading" data-phase={pendingReply}>
              <span className="mc-reply-mascot" aria-hidden="true">
                <MascotSvg/>
              </span>
              <div className="mc-reply-loading-content">
                {!waiting && labels?.typingAriaLabel ? (
                  <>
                    <span className="sr-only">{labels.typingAriaLabel}</span>
                    <span className="mc-typing-label" aria-hidden="true">{copy.statusThinking}</span>
                  </>
                ) : (
                  <span className="mc-typing-label">{waiting ? copy.statusWaiting : copy.statusThinking}</span>
                )}
                <span className="mc-reply-dots" aria-hidden="true"><span/><span/><span/></span>
              </div>
            </div>
          )}
        </div>

        {!composerPaused && <form className="mc-form" autoComplete="off" onSubmit={handleFormSubmit}>
          <input
            ref={inputRef}
            className="mc-input"
            type="text"
            dir="auto"
            enterKeyHint="send"
            value={inputValue}
            placeholder={resolvedPlaceholder}
            aria-label={copy.inputLabel}
            maxLength={CHAT_MESSAGE_LIMIT}
            onFocus={() => {
              if (stateRef.current === 'idle') applyState('listening');
            }}
            onBlur={() => {
              if (typeTimerRef.current) clearTimeout(typeTimerRef.current);
              if (
                !busyRef.current &&
                (stateRef.current === 'listening' ||
                  stateRef.current === 'typing' ||
                  stateRef.current === 'thinking')
              ) {
                applyState('idle');
              }
            }}
            onChange={(e) => handleInputChange(e.target.value)}
          />
          <button
            className="mc-send"
            type="submit"
            aria-disabled={busy || !inputValue.trim() || (coolingDown && !requestedMascotAction(inputValue) && !getLocalReply?.(inputValue))}
            aria-busy={busy}
            aria-label={copy.sendLabel}
            title={copy.sendLabel}
          >
            <span key={sendCount} className={sendCount ? 'mc-send-flight' : undefined}><SolarIcon name="plain-linear"/></span>
          </button>
        </form>}
      </section>

      <div
        className={`mc-teaser${showTeaser ? ' show' : ''}`}
        role="status"
        aria-live="polite"
        onClick={() => void open()}
      >
        {showTeaser ? resolvedTeaser : ''}
      </div>

      <button
        ref={launcherRef}
        className="mc-launcher"
        type="button"
        aria-label={isOpen ? copy.closeChatLabel : copy.openChatLabel}
        title={isOpen ? copy.closeChatLabel : copy.openChatLabel}
        aria-expanded={isOpen}
        aria-controls={panelId}
        onPointerEnter={event => {
          if (event.pointerType === 'touch') return;
          if (!isOpenRef.current) wave();
        }}
        onClick={() => {
          if (isOpenRef.current) close();
          else void open();
        }}
      >
        <div className="mc-wrap">
          <div className="mc-tilt">
            <MascotSvg svgRef={svgRef} />
          </div>
        </div>
      </button>
    </div>
  );
});
