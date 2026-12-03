import 'reflect-metadata';
import {randomUUID} from 'node:crypto';
import type {INestApplication} from '@nestjs/common';
import {Test} from '@nestjs/testing';
import {PrismaPg} from '@prisma/adapter-pg';
import request from 'supertest';
import {afterAll, beforeAll, expect, it} from 'vitest';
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
let app: INestApplication;

beforeAll(async () => {
  await db.$connect();
  const passwordHash = await hashPassword(password);
  await db.staffUser.createMany({data: fixtures.map(fixture => ({...fixture, email: fixtureEmail(fixture.id), passwordHash}))});
  const testingModule = await Test.createTestingModule({imports: [AppModule]})
    .overrideProvider(PrismaService).useValue(db)
    .overrideProvider(GeminiChatProvider).useValue({ready: true})
    .compile();
  app = testingModule.createNestApplication();
  await app.init();
});

afterAll(async () => {
  await app?.close();
  const ids = fixtures.map(fixture => fixture.id);
  await db.staffAuditEvent.deleteMany({where: {actorId: {in: ids}}});
  await db.staffUser.deleteMany({where: {id: {in: ids}}});
  await db.$disconnect();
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
  for (const fixture of fixtures.slice(1)) {
    const {agent, csrf} = await signIn(fixture.id);
    await agent.get(endpoint).expect(403);
    await agent.post(endpoint).set('Origin', origin).set('X-CSRF-Token', csrf).send({enabled: false}).expect(403);
  }
  const {agent, csrf} = await signIn(fixtures[0].id);
  const save = (body: {enabled: boolean | string}) => agent.post(endpoint).set('Origin', origin).set('X-CSRF-Token', csrf).send(body);
  await agent.get(endpoint).expect(200, {enabled: true});
  await agent.post(endpoint).set('Origin', origin).send({enabled: false}).expect(403);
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
