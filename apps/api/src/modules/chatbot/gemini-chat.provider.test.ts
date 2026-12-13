import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {buildChatContext} from './chat-knowledge.js';
import {GeminiChatProvider} from './gemini-chat.provider.js';

beforeEach(() => {
  vi.stubEnv('CHATBOT_GEMINI_ENABLED', 'true');
  vi.stubEnv('GEMINI_API_KEY', 'synthetic-test-key');
  vi.stubEnv('GEMINI_MODEL', undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('sends one structured request to Gemini with bounded reasoning and redacted input', async () => {
  const text = JSON.stringify({text: 'It depends on your goal.', intent: 'chat', topic: null, resourceIds: [], workflowId: null});
  const fetch = vi.fn().mockResolvedValue(Response.json({
    candidates: [{finishReason: 'STOP', content: {role: 'model', parts: [{text}]}}],
    usageMetadata: {promptTokenCount: 121, candidatesTokenCount: 20, thoughtsTokenCount: 5},
  }));
  vi.stubGlobal('fetch', fetch);
  const context = buildChatContext({
    locale: 'en', message: 'Compare Google Ads and billboards. Reach me at qa@example.invalid', history: [],
  });
  const answer = await new GeminiChatProvider().generate(context, AbortSignal.timeout(5_000));
  expect(answer).toEqual({text, inputTokens: 121, answerTokens: 20, thinkingTokens: 5});
  expect(fetch).toHaveBeenCalledTimes(1);
  const [url, options] = fetch.mock.calls[0]!;
  expect(String(url)).toMatch(/\/models\/gemini-3\.5-flash-lite:generateContent$/);
  expect(options.body).not.toContain('qa@example.invalid');
  expect(options.body).not.toContain('synthetic-test-key');
  expect(JSON.parse(options.body).systemInstruction.parts[0].text).toContain('You are Mora (مورا in Arabic)');
  expect(JSON.parse(options.body).generationConfig).toMatchObject({
    responseMimeType: 'application/json', thinkingConfig: {thinkingLevel: 'MEDIUM'},
  });
});

it('does not retry Google quota responses', async () => {
  const fetch = vi.fn().mockResolvedValue(Response.json({
    error: {code: 429, status: 'RESOURCE_EXHAUSTED', message: 'synthetic quota detail'},
  }, {status: 429}));
  vi.stubGlobal('fetch', fetch);
  const context = buildChatContext({locale: 'ar', message: 'ولا يا بوب', history: []});
  await expect(new GeminiChatProvider().generate(context, AbortSignal.timeout(5_000))).rejects.toMatchObject({outcome: 'provider_quota'});
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('classifies Google billing denials without retaining the upstream message', async () => {
  const fetch = vi.fn().mockResolvedValue(Response.json({
    error: {code: 403, status: 'PERMISSION_DENIED', message: 'The free tier is unavailable for this project. Check billing.'},
  }, {status: 403}));
  vi.stubGlobal('fetch', fetch);
  const context = buildChatContext({locale: 'en', message: 'Hello Bob', history: []});
  await expect(new GeminiChatProvider().generate(context, AbortSignal.timeout(5_000))).rejects.toMatchObject({
    message: 'provider_billing', outcome: 'provider_billing', providerStatus: 403,
  });
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('cancels the provider HTTP request on timeout', async () => {
  const fetch = vi.fn().mockImplementation((_url: unknown, options: RequestInit) => new Promise((_resolve, reject) => {
    options.signal?.addEventListener('abort', () => reject(options.signal?.reason), {once: true});
  }));
  vi.stubGlobal('fetch', fetch);
  const context = buildChatContext({locale: 'en', message: 'Hello Bob', history: []});
  const controller = new AbortController();
  const answer = new GeminiChatProvider().generate(context, controller.signal);
  await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
  const failure = expect(answer).rejects.toMatchObject({outcome: 'timeout'});
  controller.abort();
  await failure;
});
