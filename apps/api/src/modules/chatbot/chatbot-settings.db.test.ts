import 'reflect-metadata';
import {randomUUID} from 'node:crypto';
import type {INestApplication} from '@nestjs/common';
import {Test} from '@nestjs/testing';
import {PrismaPg} from '@prisma/adapter-pg';
import {proxyClient, signProxy} from '@amc/shared/server';
import request from 'supertest';
import {afterAll, beforeAll, expect, it, vi} from 'vitest';
import {AppModule} from '../../app.module.js';
import {PrismaClient} from '../../generated/prisma/client.js';
import {PrismaService} from '../../prisma/prisma.service.js';
import {hashPassword} from '../auth/security.js';
import {GeminiChatProvider} from './gemini-chat.provider.js';

const connectionString = process.env.TEST_DATABASE_URL;
if (!connectionString) throw new Error('TEST_DATABASE_URL required');
const url = new URL(connectionString);
if (process.env.NODE_ENV === 'production' || !['localhost', '127.0.0.1'].includes(url.hostname) || !url.pathname.endsWith('_test')) {
  throw new Error('Isolated local *_test database required');
}

const db = new PrismaClient({adapter: new PrismaPg({connectionString})});
const fixtures = [{id: randomUUID(), role: 'ADMIN'}, {id: randomUUID(), role: 'RECEPTIONIST'}, {id: randomUUID(), role: 'MANAGER'}] as const;
const password = 'Isolated chatbot fixture password 123';
const fixtureEmail = (id: string) => `${id}@example.invalid`;
const proxySecret = 'isolated-chatbot-proxy-test-secret'.repeat(3);
const generate = vi.fn().mockResolvedValue({
  text: JSON.stringify({text: 'Bob can help you book a meeting.', intent: 'booking', topic: null, resourceIds: [], workflowId: null}),
});
let app: INestApplication;

beforeAll(async () => {
  vi.stubEnv('STAFF_PROXY_SECRET', proxySecret);
  vi.stubEnv('CHATBOT_DAILY_LIMIT', '100');
  await db.$connect();
  const passwordHash = await hashPassword(password);
  await db.staffUser.createMany({data: fixtures.map(fixture => ({...fixture, email: fixtureEmail(fixture.id), passwordHash}))});
  const testingModule = await Test.createTestingModule({imports: [AppModule]})
    .overrideProvider(PrismaService).useValue(db)
    .overrideProvider(GeminiChatProvider).useValue({ready: true, generate})
    .compile();
  app = testingModule.createNestApplication({rawBody: true});
  await app.init();
});

afterAll(async () => {
  await app?.close();
  const ids = fixtures.map(fixture => fixture.id);
  await db.staffAuditEvent.deleteMany({where: {actorId: {in: ids}}});
  await db.staffUser.deleteMany({where: {id: {in: ids}}});
  await db.$disconnect();
  vi.unstubAllEnvs();
});

it('publishes the persisted switch and audits only authorized changes', async () => {
  const server = app.getHttpServer();
  const origin = 'http://localhost:3000';
  const endpoint = '/staff/chatbot-settings';
  const signIn = async (id: string) => {
    const agent = request.agent(server);
    const login = await agent.post('/staff/auth/login').set('Origin', origin).send({email: fixtureEmail(id), password}).expect(200);
    return {agent, csrf: login.body.csrfToken as string};
  };

  await request(server).get('/chatbot/status').expect(200, {enabled: true});
  await request(server).get(endpoint).expect(401);
  await request(server).post(endpoint+'/header-image').send({previous:null,image:null}).expect(401);
  for (const fixture of fixtures.slice(1)) {
    const {agent, csrf} = await signIn(fixture.id);
    await agent.get(endpoint).expect(403);
    await agent.post(endpoint+'/header-image').set('Origin',origin).set('X-CSRF-Token',csrf).send({previous:null,image:null}).expect(403);
    await agent.post(endpoint).set('Origin', origin).set('X-CSRF-Token', csrf).send({enabled: false}).expect(403);
  }
  const {agent, csrf} = await signIn(fixtures[0].id);
  const save = (body: {enabled: boolean | string}) => agent.post(endpoint).set('Origin', origin).set('X-CSRF-Token', csrf).send(body);
  await agent.get(endpoint).expect(200, {enabled: true});
  await agent.post(endpoint).set('Origin', origin).send({enabled: false}).expect(403);
  await agent.post(endpoint+'/header-image').set('Origin',origin).send({previous:null,image:null}).expect(403);
  await save({enabled: 'false'}).expect(400);
  try {
    await save({enabled: false}).expect(200, {enabled: false});
    await request(server).get('/chatbot/status').expect('Cache-Control', 'no-store').expect(200, {enabled: false});
    await request(server).post('/chatbot/reply').send({locale: 'en', message: 'Hi Bob'}).expect(403, {code: 'CHAT_DISABLED'});
    await save({enabled: false}).expect(200, {enabled: false});
    expect(await db.staffAuditEvent.count({where: {actorId: fixtures[0].id, action: 'CHATBOT_SETTINGS_UPDATED'}})).toBe(1);
  } finally {
    await save({enabled: true}).expect(200, {enabled: true});
  }
  await request(server).get('/chatbot/status').expect(200, {enabled: true});
});

it('accepts a signed direct booking reply during provider failure and enforces the PostgreSQL per-client limit', async () => {
  generate.mockClear();
  generate.mockRejectedValue(new Error('Gemini unavailable'));
  const path = '/chatbot/reply';
  const origin = 'http://localhost:3000';
  const body = JSON.stringify({locale: 'ar', message: 'حجز اجتماع'});
  const firstClient = proxyClient(proxySecret, randomUUID());
  const secondClient = proxyClient(proxySecret, randomUUID());
  const send = (client: string) => {
    const time = String(Date.now());
    return request(app.getHttpServer()).post(path)
      .set('Content-Type', 'application/json').set('Origin', origin)
      .set('X-AMC-Client', client).set('X-AMC-Proxy-Time', time)
      .set('X-AMC-Proxy-Signature', signProxy(proxySecret, {time, method: 'POST', path, origin, client, body, cookie: ''}))
      .send(body);
  };

  const response = await send(firstClient).expect(200).expect('Cache-Control', 'no-store');
  expect(response.body.links[0].href).toBe('/ar/booking');
  for (let count = 1; count < 8; count += 1) await send(firstClient).expect(200);
  await send(firstClient).expect(429).expect(({body}) => {expect(body.code).toBe('CHAT_RATE_LIMIT');});
  await send(secondClient).expect(200);
  expect(generate).not.toHaveBeenCalled();
});
