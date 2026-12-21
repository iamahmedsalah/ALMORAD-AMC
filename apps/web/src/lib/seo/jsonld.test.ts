import { llmsText } from '../llms';
import { afterEach, expect, it, vi } from 'vitest';
import { publicContact } from '../public-contact';
import {
  aboutPageJsonLd,
  breadcrumbJsonLd,
  faqPageJsonLd,
  organizationJsonLd,
  serializeJsonLd,
  serviceJsonLd,
  servicesCollectionJsonLd,
  websiteJsonLd,
} from './jsonld';

afterEach(() => vi.unstubAllEnvs());

it('uses one site identity for both languages, linked to the factual organization', () => {
  const website = websiteJsonLd('https://almorad-amc.com');
  expect(website).toMatchObject({
    '@type': 'WebSite',
    '@id': 'https://almorad-amc.com/#website',
    url: 'https://almorad-amc.com/',
    name: 'ALMORAD AMC',
    inLanguage: ['en', 'ar'],
    publisher: { '@id': 'https://almorad-amc.com/#organization' },
  });
  expect(website.alternateName).toContain('المراد AMC');
});

it('escapes closing-tag characters when serializing JSON-LD', () => {
  expect(serializeJsonLd({ text: '</script><script>alert(1)</script>' })).not.toContain('<');
});

it('builds factual Organization JSON-LD with verified address, logo, and social profiles', () => {
  vi.stubEnv('NEXT_PUBLIC_CONTACT_PHONE', undefined);
  const org = organizationJsonLd('en', 'https://almorad-amc.com');
  expect(org['@type']).toBe('Organization');
  expect(org.name).toBe('ALMORAD AMC');
  expect(org.url).toBe('https://almorad-amc.com');
  expect(org.logo).toEqual({
    '@type': 'ImageObject',
    url: 'https://almorad-amc.com/icon-512.png',
    width: 512,
    height: 512,
  });
  expect(org.address).toEqual({
    '@type': 'PostalAddress',
    streetAddress: '18 Zaki Ragab Street, High Class 1 Tower, Floor 7',
    addressLocality: 'Smouha',
    addressRegion: 'Alexandria Governorate',
    addressCountry: 'EG',
  });
  expect(org.geo).toEqual({
    '@type': 'GeoCoordinates',
    latitude: 31.2075855,
    longitude: 29.9365845,
  });
  expect(org.hasMap).toContain('ChIJPSldNk_Y7kkRBxgjOErbf5E');
  expect(org.brand).toEqual({ '@type': 'Brand', name: 'ALMORAD AMC', alternateName: 'المراد AMC' });
  expect(org.hasOfferCatalog?.itemListElement.length).toBe(15);
  expect(Array.isArray(org.areaServed)).toBe(true);
  expect(Array.isArray(org.sameAs)).toBe(true);
  expect(org.sameAs?.length).toBeGreaterThan(0);
  expect(org.contactPoint.telephone).toBe('+201132857306');
});

it.each(['en', 'ar'] as const)('keeps the %s office, organization and llms.txt phone consistent with a configured number', (locale) => {
  vi.stubEnv('NEXT_PUBLIC_CONTACT_PHONE', '+20 100 000 0000');
  vi.stubEnv('NEXT_PUBLIC_CONTACT_EMAIL', 'hello@almorad-amc.com');
  const org = organizationJsonLd(locale, 'https://almorad-amc.com');
  const contact = publicContact(locale);
  const llms = llmsText();
  expect(llms).toContain(contact.phone);
  expect(llms).toContain(contact.dialPhone);
  expect(org.telephone).toBe(contact.dialPhone);
  expect(org.contactPoint).toEqual({
    '@type': 'ContactPoint',
    contactType: 'customer service',
    email: 'hello@almorad-amc.com',
    telephone: '+201000000000',
    availableLanguage: ['English', 'Arabic'],
  });
});

it('builds FAQPage, Service, CollectionPage, AboutPage, and BreadcrumbList schemas', () => {
  const faq = faqPageJsonLd([['Q1', 'A1']]);
  expect(faq['@type']).toBe('FAQPage');
  expect(faq.mainEntity[0]).toEqual({
    '@type': 'Question',
    name: 'Q1',
    acceptedAnswer: { '@type': 'Answer', text: 'A1' },
  });

  const svc = serviceJsonLd({
    locale: 'en',
    origin: 'https://almorad-amc.com',
    slug: 'branding',
    name: 'Branding',
    description: 'Brand identity',
    category: 'Marketing',
  });
  expect(svc['@type']).toBe('Service');
  expect(svc.category).toBe('Marketing');
  expect(svc.inLanguage).toBe('en-US');
  expect(svc.provider['@id']).toBe('https://almorad-amc.com/#organization');

  const collection = servicesCollectionJsonLd(
    'en',
    'https://almorad-amc.com',
    'Services',
    'Our services'
  );
  expect(collection['@type']).toBe('CollectionPage');
  expect(collection.mainEntity.itemListElement.length).toBe(15);

  const about = aboutPageJsonLd('ar', 'https://almorad-amc.com', 'من نحن', 'وصف');
  expect(about['@type']).toBe('AboutPage');
  expect(about.inLanguage).toBe('ar-EG');

  const crumbs = breadcrumbJsonLd([
    { name: 'Home', item: 'https://almorad-amc.com/en' },
    { name: 'Services', item: 'https://almorad-amc.com/en/services' },
  ]);
  expect(crumbs.itemListElement[1]?.position).toBe(2);
});

it('drops previous coordinates and uses the current address everywhere',()=>{
  vi.stubEnv('NEXT_PUBLIC_OFFICE_ADDRESS_EN','Example office');
  const org=organizationJsonLd('en',null);
  expect(org.address.streetAddress).toBe('Example office');
  expect(org.geo).toBeUndefined();
  expect(llmsText()).toContain('Example office');
  expect(llmsText()).not.toContain('Zaki Ragab');
});
