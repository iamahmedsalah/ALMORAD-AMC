import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {NextRequest} from 'next/server';
import {forward} from './api-proxy';
import {signProxy} from '@amc/shared/server';

const origin='https://studio.example.invalid';
const request=(path:string,body?:string,requestOrigin=origin)=>new NextRequest(`${origin}/api/${path}`,{method:body===undefined?'GET':'POST',headers:body===undefined?{}:{origin:requestOrigin,'content-type':'application/json'},body});
beforeEach(()=>{
 vi.stubEnv('NODE_ENV','production');vi.stubEnv('WEB_ORIGIN',origin);
 vi.stubEnv('STAFF_API_ORIGIN','https://backend.example.invalid');vi.stubEnv('STAFF_PROXY_SECRET','x'.repeat(64));
});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
describe('public API proxy failure boundary',()=>{
 for(const namespace of ['contact','booking'] as const)it(`normalizes platform invocation failures for ${namespace}`,async()=>{
  const fetch=vi.fn().mockResolvedValue(new Response('FUNCTION_INVOCATION_FAILED internal deployment details',{status:500,headers:{'content-type':'text/plain'}}));vi.stubGlobal('fetch',fetch);
  const response=await forward(request(`${namespace}/x`,namespace==='contact'?'{}':undefined),namespace==='contact'?'submit':'config',namespace);
  expect(response.status).toBe(503);expect(await response.json()).toEqual({message:namespace==='contact'?'Contact service unavailable':'Booking service unavailable'});
  expect(response.headers.get('cache-control')).toBe('private, no-store');
 });
 it('rejects malformed JSON even if the upstream labels it JSON',async()=>{
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response('FUNCTION_INVOCATION_FAILED',{status:500,headers:{'content-type':'application/json'}})));
  const response=await forward(request('booking/config'),'config','booking');expect(response.status).toBe(503);
 });
 it('preserves successful committed-contact responses and signs the upstream request',async()=>{
  const fetch=vi.fn().mockResolvedValue(Response.json({accepted:true},{status:201}));vi.stubGlobal('fetch',fetch);
  const response=await forward(request('contact/submit','{}'),'submit','contact');
  expect(response.status).toBe(201);expect(await response.json()).toEqual({accepted:true});
  const [url,options]=fetch.mock.calls[0]!;expect(String(url)).toBe('https://backend.example.invalid/contact/submit');
  expect(options.headers.get('X-AMC-Proxy-Signature')).toBeTruthy();expect(options.headers.get('Origin')).toBe(origin);
 });
 it('preserves booking conflict responses rather than inventing success',async()=>{
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(Response.json({message:'Slot unavailable'},{status:409})));
  const response=await forward(request('booking/create','{}'),'create','booking');expect(response.status).toBe(409);expect(await response.json()).toEqual({message:'Slot unavailable'});
 });
 it('forwards booking details at the existing schema limits in UTF-8 and still caps the request',async()=>{
  const fetch=vi.fn().mockResolvedValue(Response.json({booking:{status:'CONFIRMED'}},{status:201}));
  vi.stubGlobal('fetch',fetch);
  const body=JSON.stringify({clientName:'م'.repeat(120),clientTitle:'م'.repeat(120),company:'م'.repeat(120),notes:'界'.repeat(1500)});
  expect(Buffer.byteLength(body)).toBeGreaterThan(4096);
  expect((await forward(request('booking/create',body),'create','booking')).status).toBe(201);
  expect(fetch.mock.calls[0]?.[1].body).toBe(body);
  expect((await forward(request('booking/create',JSON.stringify('م'.repeat(9000))),'create','booking')).status).toBe(413);
  expect(fetch).toHaveBeenCalledTimes(1);
 });
 it('returns an unavailable response when the backend cannot be reached',async()=>{
  vi.stubGlobal('fetch',vi.fn().mockRejectedValue(new Error('network unavailable')));
  expect((await forward(request('booking/config'),'config','booking')).status).toBe(503);
 });
 it('rejects malformed and foreign origins without reaching the backend',async()=>{
  const fetch=vi.fn();vi.stubGlobal('fetch',fetch);
  for(const value of ['invalid-origin','https://other.example.invalid'])expect((await forward(request('contact/submit','{}',value),'submit','contact')).status).toBe(403);
  expect(fetch).not.toHaveBeenCalled();
 });
 it('fails closed when the signing secret is missing in production',async()=>{
  vi.stubEnv('STAFF_PROXY_SECRET',undefined);const fetch=vi.fn();vi.stubGlobal('fetch',fetch);
  expect((await forward(request('booking/config'),'config','booking')).status).toBe(503);expect(fetch).not.toHaveBeenCalled();
 });
 it('forwards staff account deletion and inquiry management routes',async()=>{
  const fetch=vi.fn().mockImplementation(()=>Promise.resolve(Response.json({deleted:true},{status:200})));vi.stubGlobal('fetch',fetch);
  for(const endpoint of ['accounts/delete','inquiries/create','inquiries/delete']){
   const response=await forward(request(`staff/${endpoint}`,'{}'),endpoint,'staff');
   expect(response.status).toBe(200);
  }
  expect(fetch).toHaveBeenCalledTimes(3);
 });
 it('signs the exact Bob payload without forwarding cookies', async () => {
  const fetch = vi.fn().mockResolvedValue(Response.json({text: 'Hi, I’m Bob.'}));
  vi.stubGlobal('fetch', fetch);
  const body = JSON.stringify({locale: 'ar', message: 'أهلا'});
  const incoming = request('chatbot/reply', body);
  incoming.headers.set('cookie', 'staff=private');
  const response = await forward(incoming, 'reply', 'chatbot');
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  const [url, options] = fetch.mock.calls[0]!;
  expect(String(url)).toBe('https://backend.example.invalid/chatbot/reply');
  expect(options.headers.has('cookie')).toBe(false);
  expect(options.body).toBe(body);
  expect(options.headers.get('x-amc-proxy-signature')).toBe(signProxy('x'.repeat(64), {
   time: options.headers.get('x-amc-proxy-time'), method: 'POST', path: '/chatbot/reply',
   origin, client: options.headers.get('x-amc-client'), body, cookie: '',
  }));
 });
 it('rejects oversized chatbot payloads and foreign origins before the API', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  expect((await forward(request('chatbot/reply', JSON.stringify('م'.repeat(4200))), 'reply', 'chatbot')).status).toBe(413);
  expect((await forward(request('chatbot/reply', '{}', 'https://foreign.example.invalid'), 'reply', 'chatbot')).status).toBe(403);
  expect(fetch).not.toHaveBeenCalled();
 });
 it('preserves the Retry-After header for a rate-limited Bob reply', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({message:'Too many requests'}, {
   status:429,headers:{'Retry-After':'15'},
  })));
  const response=await forward(request('chatbot/reply','{}'),'reply','chatbot');
  expect(response.status).toBe(429);
  expect(response.headers.get('retry-after')).toBe('15');
 });
});
