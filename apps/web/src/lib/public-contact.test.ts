import {afterEach,expect,it,vi} from 'vitest';
import {publicContact} from './public-contact';
afterEach(()=>vi.unstubAllEnvs());
it.each(['en','ar'] as const)('uses the approved office phone and accepts verified directions in %s',locale=>{
  vi.stubEnv('NEXT_PUBLIC_CONTACT_EMAIL',undefined);
  vi.stubEnv('NEXT_PUBLIC_CONTACT_PHONE',undefined);
  vi.stubEnv('NEXT_PUBLIC_OFFICE_ADDRESS_'+locale.toUpperCase(),undefined);
  vi.stubEnv('NEXT_PUBLIC_MAPS_URL','https://maps.google.com/?q=test');
  expect(publicContact(locale)).toEqual({email:undefined,phone:'01132857306',dialPhone:'+201132857306',address:expect.any(String),maps:'https://maps.google.com/?q=test',customAddress:false});
});
it('rejects unsafe contact and directions values',()=>{vi.stubEnv('NEXT_PUBLIC_CONTACT_EMAIL','bad\nvalue');expect(()=>publicContact('en')).toThrow();vi.stubEnv('NEXT_PUBLIC_CONTACT_EMAIL',undefined);vi.stubEnv('NEXT_PUBLIC_MAPS_URL','https://maps.google.com.evil.invalid/');expect(()=>publicContact('ar')).toThrow();});
it('accepts configured bilingual details and approved maps hosts',()=>{vi.stubEnv('NEXT_PUBLIC_CONTACT_EMAIL','studio@example.invalid');vi.stubEnv('NEXT_PUBLIC_CONTACT_PHONE','+20 100 000 0000');vi.stubEnv('NEXT_PUBLIC_OFFICE_ADDRESS_AR','عنوان تجريبي للاختبار');vi.stubEnv('NEXT_PUBLIC_MAPS_URL','https://maps.app.goo.gl/test');expect(publicContact('ar').address).toBe('عنوان تجريبي للاختبار');expect(publicContact('ar').maps).toBe('https://maps.app.goo.gl/test');});

it('uses one configured number and changes map search when the office moves',()=>{
  vi.stubEnv('NEXT_PUBLIC_CONTACT_PHONE','010 0000 0000');
  vi.stubEnv('NEXT_PUBLIC_OFFICE_ADDRESS_EN','Example office');
  vi.stubEnv('NEXT_PUBLIC_OFFICE_ADDRESS_AR','عنوان الاختبار');
  vi.stubEnv('NEXT_PUBLIC_MAPS_URL',undefined);
  expect(publicContact('en')).toMatchObject({phone:'01000000000',dialPhone:'+201000000000',address:'Example office'});
  expect(publicContact('ar')).toMatchObject({phone:'01000000000',address:'عنوان الاختبار'});
  expect(publicContact('ar').maps).toContain('query=Example%20office');
  vi.stubEnv('NEXT_PUBLIC_CONTACT_PHONE','tel:123');
  expect(()=>publicContact('en')).toThrow();
});
