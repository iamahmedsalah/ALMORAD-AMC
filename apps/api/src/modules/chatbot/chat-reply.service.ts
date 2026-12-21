import {createHash} from 'node:crypto';
import {ForbiddenException, HttpException, Inject, Injectable, ServiceUnavailableException} from '@nestjs/common';
import {getStorageToken, type ThrottlerStorage} from '@nestjs/throttler';
import {officeAddress, pillars, services, type Locale} from '@amc/shared';
import {bookingAccessHelp, chatNavigation, chatReplySchema, hasPrivateBookingLink, isPersonalBookingQuestion, type ChatLink, type ChatReply, type ChatRequest} from '@amc/shared/chat';
import {PrismaService} from '../../prisma/prisma.service.js';
import {buildChatContext, isDirectBookingRequest, redactChatText} from './chat-knowledge.js';
import {serviceLink} from './chat-resources.js';
import {ChatProviderError, GeminiChatProvider, modelReplySchema} from './gemini-chat.provider.js';

const minute = 60_000;
const day = 24 * 60 * minute;
const providerDeadlineMs = 9_000;
const bookingText = {
  ar: 'افتح صفحة الحجز واختار الخدمة وطريقة الاجتماع، وهتشوف المواعيد المتاحة. تأكيد الموعد بيظهر من صفحة الحجز بعد ما تكمل الخطوات.',
  en: 'Open booking to choose the service and meeting format and see available times. The booking page confirms your appointment after you complete the steps.',
};
const modelLink = /(?:\]\s*\(|\b[a-z0-9-]+\.[a-z]{2,}(?:\/|\b)|\b(?:javascript|data):|<[^>]+>)/i;
const unverifiedBusinessClaim = /(?:[$€£]\s*\p{Nd}|\p{Nd}[\p{Nd},.]*\s*(?:EGP|USD|جنيه|دولار)(?!\p{L})|\b(?:i|we) (?:have )?(?:booked|scheduled|confirmed) (?:you|your appointment)|\byou(?:'re| are) booked\b|تم (?:تأكيد|حجز) موعدك|حجزتلك|أكدت حجزك)/iu;

function throttleKey(bucket: string) {
  // RequestThrottle stores opaque SHA-256 keys in a CHAR(64) column.
  return createHash('sha256').update(bucket).digest('hex');
}

function businessText(intent: string, locale: Locale) {
  const ar = locale === 'ar';
  switch (intent) {
    case 'booking':
      return bookingText[locale];
    case 'pricing':
      return ar ? 'التكلفة بتتحدد حسب نطاق المشروع وأهدافك. تقدر تتواصل مع الفريق عشان تناقش عرض سعر، أو تحجز استشارة.' : 'Pricing depends on your goals and project scope. Contact the team to discuss a quote or book a consultation.';
    case 'contact':
      return ar ? 'مقرنا في ' + officeAddress.ar + '. تقدر تبعت استفسارك أو تشوف طرق التواصل في صفحة التواصل.' : 'Our studio is at ' + officeAddress.en + '. Visit the contact page to reach the team.';
    case 'support':
      return ar ? 'لو الخطوات وقفت معاك، ابعت للفريق من صفحة التواصل عشان يساعدوك. ضيف تفاصيل المشكلة هناك من غير بيانات حساسة.' : 'If something isn’t working, contact the team with a short description so they can help. Leave out sensitive details.';
    case 'services':
      return pillars.map(pillar => pillar[locale] + '\n' + services.filter(service => service.pillar === pillar.id)
        .map(service => '• ' + service[locale]).join('\n')).join('\n\n');
  }
}

function resolveReply(raw: string | undefined, locale: Locale, context: ReturnType<typeof buildChatContext>): ChatReply {
  let result;
  try {
    result = modelReplySchema.parse(JSON.parse(raw ?? ''));
  } catch {
    throw new ChatProviderError('invalid_reply');
  }
  const intent = context.requiredIntent ?? result.intent;
  const text = businessText(intent, locale) ?? result.text;
  if (text === result.text && (redactChatText(text) !== text || modelLink.test(text) || unverifiedBusinessClaim.test(text))) {
    throw new ChatProviderError('invalid_reply');
  }
  const topic = result.topic ?? context.reference.previousTopic;
  const active = services.find(service => service.slug === topic);
  const workflow = context.entries.find(entry => entry.workflowId === result.workflowId);
  const links = new Map<string, ChatLink>();
  const add = (id: string) => {
    const link = context.resources.get(id);
    if (link) links.set(link.href, link);
  };
  if (intent === 'booking') add('booking');
  if (intent === 'pricing') {add('contact'); add('booking');}
  if (intent === 'contact' || intent === 'support') add('contact');
  if (intent === 'services') add('services');
  if (intent === 'service' && active) {
    const link = serviceLink(active, locale);
    links.set(link.href, link);
  }
  for (const id of result.resourceIds) add(id);
  return chatReplySchema.parse({
    text, links: Array.from(links.values()).slice(0, 8), topic: active?.slug,
    diagram: workflow ? {title: locale === 'ar' ? 'خطوات العمل' : 'How it works', steps: workflow.detail.steps} : undefined,
  });
}

@Injectable()
export class ChatReplyService {
  private readonly dailyLimit = Math.max(1, Math.min(10_000, Number.parseInt(process.env.CHATBOT_DAILY_LIMIT ?? '', 10) || 100));

  constructor(
    @Inject(PrismaService) private readonly db: PrismaService,
    @Inject(getStorageToken()) private readonly throttle: ThrottlerStorage,
    @Inject(GeminiChatProvider) private readonly provider: GeminiChatProvider,
  ) {}

  async status() {
    const setting = await this.db.chatbotSettings.findUniqueOrThrow({where: {id: 1}, select: {enabled: true,headerImage:true}});
    const enabled=setting.enabled && this.provider.ready;
    return enabled&&setting.headerImage?{enabled,headerImage:setting.headerImage}:{enabled};
  }

  async reply(request: ChatRequest, client?: string): Promise<ChatReply> {
    const started = performance.now();
    const signal = AbortSignal.timeout(providerDeadlineMs);
    const setting = await this.db.chatbotSettings.findUniqueOrThrow({where: {id: 1}, select: {enabled: true}});
    if (!setting.enabled || !this.provider.ready) throw new ForbiddenException({code: 'CHAT_DISABLED'});
    if (!client) throw new ForbiddenException();

    const personal = await this.throttle.increment(throttleKey('bob:client:' + client), minute, 8, minute, 'bob');
    if (personal.isBlocked || personal.totalHits > 8) this.rateLimited(started, 'client', personal.timeToBlockExpire || personal.timeToExpire);
    const pastedLink = hasPrivateBookingLink(request.message);
    if (pastedLink || isPersonalBookingQuestion(request.message)) {
      this.record(started, 'ok', {source: 'booking_access'});
      return {...bookingAccessHelp(request.locale, pastedLink), topic: request.topic};
    }
    if (isDirectBookingRequest(request.message)) {
      this.record(started, 'ok', {source: 'booking_link'});
      return {text: bookingText[request.locale], links: [chatNavigation(request.locale).booking], topic: request.topic};
    }

    const now = new Date();
    const utcDay = now.toISOString().slice(0, 10);
    const resetSeconds = Math.ceil((Date.parse(utcDay) + day - now.getTime()) / 1_000);
    const daily = await this.throttle.increment(throttleKey('bob:daily:' + utcDay), day, this.dailyLimit, day, 'bob');
    if (daily.isBlocked || daily.totalHits > this.dailyLimit) this.rateLimited(started, 'daily', resetSeconds);

    const context = buildChatContext(request);
    let usage: {inputTokens?: number; answerTokens?: number; thinkingTokens?: number} = {};
    try {
      const {text, ...tokens} = await this.provider.generate(context, signal);
      usage = tokens;
      const reply = resolveReply(text, request.locale, context);
      this.record(started, 'ok', {thinking: context.thinking, ...usage});
      return reply;
    } catch (error) {
      const providerError = error instanceof ChatProviderError ? error : undefined;
      this.record(started, providerError?.outcome ?? 'invalid_reply', {
        thinking: context.thinking, providerStatus: providerError?.providerStatus, ...usage,
      });
      throw new ServiceUnavailableException({code: 'CHAT_UNAVAILABLE'});
    }
  }

  private record(started: number, outcome: string, counts = {}) {
    console.info(JSON.stringify({event: 'bob_chat_reply', outcome, elapsedMs: Math.round(performance.now() - started), ...counts}));
  }

  private rateLimited(started: number, scope: 'client' | 'daily', retryAfterSeconds: number): never {
    this.record(started, scope + '_limit');
    throw new HttpException({code: 'CHAT_RATE_LIMIT', scope, retryAfterSeconds}, 429);
  }
}
