import 'reflect-metadata';
import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';
import type {INestApplication} from '@nestjs/common';
import {Test} from '@nestjs/testing';
import request from 'supertest';
import {getStorageToken,ThrottlerStorageService} from '@nestjs/throttler';
import {AppModule} from './app.module.js';
import {PrismaService} from './prisma/prisma.service.js';
import {GeminiChatProvider} from './modules/chatbot/gemini-chat.provider.js';
import {proxyClient, signProxy} from '@amc/shared/server';
describe('complete API module startup and global guards', () => {
  let app: INestApplication;
  const proxySecret = 'synthetic-test-proxy-key'.repeat(4);
  const generate = vi.fn();
  const findUniqueOrThrow = vi.fn().mockResolvedValue({enabled: true});
  beforeAll(async () => {
    vi.stubEnv('STAFF_PROXY_SECRET', proxySecret);
    const testingModule = await Test.createTestingModule({imports: [AppModule]})
      .overrideProvider(getStorageToken()).useClass(ThrottlerStorageService)
      .overrideProvider(PrismaService).useValue({$queryRaw: vi.fn().mockResolvedValue([{ok: 1}]), chatbotSettings: {findUniqueOrThrow}})
      .overrideProvider(GeminiChatProvider).useValue({ready: true, generate}).compile();
    app = testingModule.createNestApplication({rawBody: true});
    await app.init();
  });
  afterAll(async () => {await app?.close(); vi.unstubAllEnvs();});
  it('starts all real guards, preserves private-route denial and enforces the request limit', async () => {
    await request(app.getHttpServer()).get('/health').expect(200);
    await request(app.getHttpServer()).get('/health/ready').expect(200, {status: 'ok', database: 'up'});
    for (let i = 0; i < 60; i++) await request(app.getHttpServer()).get('/staff/me').expect(401);
    const response = await request(app.getHttpServer()).get('/staff/me').expect(429);
    expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('serves signed Bob requests through the real controller and validates the payload', async () => {
    const path = '/chatbot/reply';
    const origin = 'http://localhost:3000';
    const body = JSON.stringify({locale: 'ar', message: 'احجزلي معاد'});
    const client = proxyClient(proxySecret, '127.0.0.1');
    const time = String(Date.now());
    const post = (raw: string) => {
      return request(app.getHttpServer()).post(path).set('Content-Type', 'application/json').set('Origin', origin)
        .set('X-AMC-Client', client).set('X-AMC-Proxy-Time', time)
        .set('X-AMC-Proxy-Signature', signProxy(proxySecret, {time, method: 'POST', path, origin, client, body, cookie: ''}))
        .send(raw);
    };
    generate.mockResolvedValue({text: JSON.stringify({text: 'بوب', intent: 'booking', topic: null, resourceIds: [], workflowId: null})});
    await request(app.getHttpServer()).get('/chatbot/status').expect(200, {enabled: true});
    const response = await post(body).expect('Cache-Control', 'no-store').expect(200);
    expect(response.body.links[0].href).toBe('/ar/booking');
    await request(app.getHttpServer()).post(path).send({locale: 'ar', message: ' '}).expect(400);
    await post(JSON.stringify({locale: 'ar', message: 'tampered'})).expect(403);
    expect(generate).toHaveBeenCalledTimes(1);
  });
});
