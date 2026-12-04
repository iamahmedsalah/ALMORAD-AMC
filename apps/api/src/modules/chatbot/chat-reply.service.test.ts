import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import type {ThrottlerStorage} from '@nestjs/throttler';
import type {ChatRequest} from '@amc/shared/chat';
import type {PrismaService} from '../../prisma/prisma.service.js';
import {ChatReplyService} from './chat-reply.service.js';
import {ChatProviderError, type GeminiChatProvider} from './gemini-chat.provider.js';

const reply = {text: 'We start by clarifying your brand goals.', intent: 'service', topic: 'branding', resourceIds: [], workflowId: null};
const request: ChatRequest = {locale: 'en', message: 'How does branding work?', history: []};
const quota = {totalHits: 1, timeToExpire: 50, isBlocked: false, timeToBlockExpire: 0};

function fixture(overrides: {admin?: boolean; ready?: boolean} = {}) {
  const settings = vi.fn().mockResolvedValue({enabled: overrides.admin ?? true});
  const increment = vi.fn().mockResolvedValue(quota);
  const generate = vi.fn().mockResolvedValue({text: JSON.stringify(reply), inputTokens: 10});
  const service = new ChatReplyService(
    {chatbotSettings: {findUniqueOrThrow: settings}} as unknown as PrismaService,
    {increment} as ThrottlerStorage,
    {ready: overrides.ready ?? true, generate} as unknown as GeminiChatProvider,
  );
  return {settings, service, increment, generate};
}

beforeEach(() => vi.spyOn(console, 'info').mockImplementation(() => {}));
afterEach(() => {vi.restoreAllMocks(); vi.unstubAllEnvs();});

describe('Bob moderated replies', () => {
  it('sends one call and builds only approved, localized links and workflows', async () => {
    const {service, generate, increment} = fixture();
    generate.mockResolvedValueOnce({text: JSON.stringify({
      ...reply, resourceIds: ['branding:source-1', 'branding:image', 'branding:video-1', 'media-buying:page', 'https://example.invalid/'],
      workflowId: 'branding:workflow',
    })});
    const answer = await service.reply({...request, message: 'عايز خطوات الهوية البصرية', locale: 'ar'}, 'client-1');
    expect(answer.topic).toBe('branding');
    expect(answer.links?.map(link => link.kind)).toEqual(['page', 'source', 'image', 'video']);
    expect(answer.links?.[0]?.href).toBe('/ar/services/branding');
    expect(answer.diagram?.steps).toHaveLength(3);
    expect(generate).toHaveBeenCalledTimes(1);
    const key = expect.stringMatching(/^[a-f0-9]{64}$/);
    expect(increment).toHaveBeenNthCalledWith(1, key, 60_000, 8, 60_000, 'bob');
    expect(increment).toHaveBeenNthCalledWith(2, key, 86_400_000, 100, 86_400_000, 'bob');
    expect(increment.mock.calls[0]?.[0]).not.toBe(increment.mock.calls[1]?.[0]);
  });

  it('protects booking facts and handles booking failures as support', async () => {
    const {service, generate} = fixture();
    generate.mockResolvedValue({text: JSON.stringify({...reply, text: 'I booked you at 10 AM for $100.'})});
    const answer = await service.reply({...request, locale: 'ar', message: 'ممكن تحجزلي معاد للخدمة اللي اتكلمنا عنها؟'}, 'client-1');
    expect(answer.text).toContain('المواعيد المتاحة');
    expect(answer.text).not.toContain('10 AM');
    expect(answer.links?.[0]?.href).toBe('/ar/booking');
    const complaint = await service.reply({...request, locale: 'ar', message: 'الحجز مش شغال'}, 'client-1');
    expect(complaint.links?.[0]?.href).toBe('/ar/contact');
    expect(generate).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['ar', 'حجز اجتماع'],
    ['ar', 'مُمكن تحجزلي معاد؟'],
    ['ar', 'عايزة أحجز'],
    ['en', 'Book a meeting'],
    ['en', 'How do I book a meeting?'],
  ] as const)('returns the %s booking page directly for %s', async (locale, message) => {
    const {service, generate, increment} = fixture();
    const answer = await service.reply({...request, locale, message, topic: 'branding'}, 'client-1');
    expect(answer).toMatchObject({topic: 'branding', links: [{kind: 'page', href: '/' + locale + '/booking'}]});
    expect(increment).toHaveBeenCalledTimes(1);
    expect(generate).not.toHaveBeenCalled();
  });

  it.each([
    ['ar', 'بوب هو ميعادي إمتى؟'],
    ['ar', 'الحجز بتاعي اتأكد؟'],
    ['en', 'Is my appointment confirmed?'],
    ['en', '/en/booking/manage#id=example&token=' + 'a'.repeat(64)],
  ] as const)('returns only private booking access guidance for %s %s', async (locale, message) => {
    const {service, generate, increment} = fixture();
    const answer = await service.reply({...request, locale, message}, 'client-1');
    expect(answer.links).toEqual([expect.objectContaining({href: '/' + locale + '/booking/manage'})]);
    expect(answer.text).not.toContain('a'.repeat(64));
    expect(increment).toHaveBeenCalledTimes(1);
    expect(generate).not.toHaveBeenCalled();
  });

  it('preserves a topic across social turns without manufacturing attachments', async () => {
    const {service, generate} = fixture();
    generate.mockResolvedValueOnce({text: JSON.stringify({...reply, intent: 'chat', topic: null, text: 'أيوه يا باشا، بوب معاك!'})});
    const answer = await service.reply({...request, locale: 'ar', message: 'ولا يا بوب', topic: 'branding'}, 'client-1');
    expect(answer).toMatchObject({topic: 'branding', text: 'أيوه يا باشا، بوب معاك!', links: []});
  });

  it.each([{admin: false}, {ready: false}])('returns disabled and never calls Gemini with %j', async disabled => {
    const {service, increment, generate} = fixture(disabled);
    await expect(service.status()).resolves.toEqual({enabled: false});
    await expect(service.reply(request, 'client-1')).rejects.toMatchObject({status: 403, response: {code: 'CHAT_DISABLED'}});
    expect(increment).not.toHaveBeenCalled();
    expect(generate).not.toHaveBeenCalled();
  });

  it.each(['client', 'daily'] as const)('stops at the %s threshold before calling Gemini', async bucket => {
    const {service, generate, increment} = fixture();
    if (bucket === 'daily') increment.mockResolvedValueOnce(quota);
    increment.mockResolvedValueOnce({...quota, totalHits: 101, isBlocked: true});
    await expect(service.reply(request, 'client-1')).rejects.toMatchObject({
      status: 429, response: {code: 'CHAT_RATE_LIMIT', scope: bucket, retryAfterSeconds: expect.any(Number)},
    });
    expect(generate).not.toHaveBeenCalled();
  });

  it.each(['timeout', 'provider_quota', 'provider_error'] as const)('returns a safe failure for %s', async outcome => {
    const {service, generate} = fixture();
    generate.mockRejectedValueOnce(new ChatProviderError(outcome));
    await expect(service.reply(request, 'client-1')).rejects.toMatchObject({status: 503, response: {code: 'CHAT_UNAVAILABLE'}});
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it('keeps the public 503 generic and logs only the classified billing failure', async () => {
    const {service, generate} = fixture();
    generate.mockRejectedValueOnce(new ChatProviderError('provider_billing', 403));
    await expect(service.reply(request, 'client-1')).rejects.toMatchObject({status: 503, response: {code: 'CHAT_UNAVAILABLE'}});
    const [logged] = vi.mocked(console.info).mock.calls[0]!;
    expect(JSON.parse(logged)).toEqual({
      event: 'bob_chat_reply', outcome: 'provider_billing', elapsedMs: expect.any(Number), thinking: 'minimal', providerStatus: 403,
    });
  });

  it.each([
    'not json',
    JSON.stringify({...reply, text: 'Visit https://example.invalid/private'}),
    JSON.stringify({...reply, text: 'Branding costs $100.'}),
    JSON.stringify({...reply, topic: 'unknown'}),
  ])(
    'rejects invalid or unsafe model output %s', async raw => {
      const {service, generate} = fixture();
      generate.mockResolvedValueOnce({text: raw});
      await expect(service.reply(request, 'client-1')).rejects.toMatchObject({status: 503, response: {code: 'CHAT_UNAVAILABLE'}});
    });
});
