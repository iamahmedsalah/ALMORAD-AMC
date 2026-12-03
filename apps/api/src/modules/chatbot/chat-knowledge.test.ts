import {describe, expect, it} from 'vitest';
import {type Locale, services} from '@amc/shared';
import type {ServiceSlug} from '@amc/shared/chat';
import {buildChatContext} from './chat-knowledge.js';

const topics: Record<ServiceSlug, Record<Locale, readonly [string, string]>> = {
  'social-media-management': {
    ar: ['محتاج حد يدير السوشيال ميديا لمشروعي', 'إيه اللي بتعملوه مع انستجرام؟'],
    en: ['I need a content calendar for my team', 'Do you publish on Instagram?'],
  },
  'personal-branding': {
    ar: ['عايز أظبط البراند الشخصي بتاعي', 'ينفع تساعدوني أجهز لينكد إن؟'],
    en: ['How do I build a personal brand?', 'Can you help with thought leadership?'],
  },
  'market-research-analysis': {
    ar: ['محتاج تحليل المنافسين قبل إطلاق المنتج', 'بتعملوا مقابلات العملاء؟'],
    en: ['Can you run competitor analysis?', 'Do you offer customer interviews?'],
  },
  branding: {
    ar: ['عايز لوجو للمنتج الجديد', 'إيه اللي داخل في تصميم هوية بصرية؟'],
    en: ['Can you develop our visual identity?', 'Do you help with a rebrand?'],
  },
  'media-buying': {
    ar: ['مين يساعدني في حملات ممولة؟', 'عايز أقيس إعلانات جوجل'],
    en: ['Can you help with paid ads?', 'How do you plan an ad budget?'],
  },
  'outdoor-advertising': {
    ar: ['عايز أحط إعلان طرق', 'بتنفذوا بيلبورد؟'],
    en: ['How do you plan billboards?', 'Can you explain OOH for a launch?'],
  },
  'corporate-events': {
    ar: ['عايز أجهز مؤتمر للشركة', 'محتاج تنظيم حدث لإطلاق منتج'],
    en: ['Can you help with a corporate event?', 'Do you plan a conference?'],
  },
  'ecommerce-consulting': {
    ar: ['محتاج تحسين المتجر الحالي', 'إزاي أزود مبيعات المتجر؟'],
    en: ['Can you do an ecommerce audit?', 'I need advice for an existing store'],
  },
  'management-consulting': {
    ar: ['محتاج مساعدة في توزيع الأدوار', 'عندكم استشارة إدارية للشركات؟'],
    en: ['Can you review our business processes?', 'Do you offer operations consulting?'],
  },
  'ecommerce-website-development': {
    ar: ['محتاج بناء متجر جديد', 'ينفع تضبطوا سلة الشراء؟'],
    en: ['Can you build a new online store?', 'Do you design checkout?'],
  },
  'company-websites-landing-pages': {
    ar: ['محتاج موقع شركة يعرض الشغل', 'عايز أعمل صفحة هبوط لحملة'],
    en: ['Can you build a company website?', 'I need a landing page for a campaign'],
  },
};

const cases = services.flatMap(service => (['ar', 'en'] as const).flatMap(locale =>
  [service[locale], ...topics[service.slug][locale]].map(message => ({locale, message, slug: service.slug}))));

describe('Bob’s bilingual public catalogue', () => {
  it.each(cases)('$locale matches $slug for $message', ({locale, message, slug}) => {
    const context = buildChatContext({locale, message, history: []});
    expect(context.entries[0]?.slug).toBe(slug);
    expect(context.entries.length).toBeLessThanOrEqual(3);
    expect(context.resources.get(slug + ':page')?.href).toBe('/' + locale + '/services/' + slug);
    expect(context.entries[0]?.detail.steps.length).toBeGreaterThanOrEqual(2);
  });

  it('selects both service contexts and increases reasoning for a comparison', () => {
    const context = buildChatContext({locale: 'ar', message: 'إيه الفرق بين استشارة متجر وبناء متجر؟', history: []});
    expect(context.thinking).toBe('medium');
    expect(context.entries.map(entry => entry.slug)).toEqual(expect.arrayContaining(['ecommerce-consulting', 'ecommerce-website-development']));
  });

  it('retains the previous service for follow-up and redacts private contact data and links', () => {
    const context = buildChatContext({
      locale: 'ar', message: 'ممكن الخطوات؟ الرقم ٠١٢٣٤٥٦٧٨٩٠', topic: 'branding',
      history: [{role: 'user', content: 'Example@example.invalid https://example.invalid/private API key: example-key'}],
    });
    expect(context.thinking).toBe('minimal');
    expect(context.entries.map(entry => entry.slug)).toContain('branding');
    expect(context.conversation.message).toBe('ممكن الخطوات؟ الرقم [redacted]');
    expect(context.conversation.history[0]?.content).toBe('[redacted] [redacted] [redacted]');
  });
});
