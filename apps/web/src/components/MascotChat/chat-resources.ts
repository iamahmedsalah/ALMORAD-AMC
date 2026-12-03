import type {Locale, services} from '@amc/shared';

export type ChatService = (typeof services)[number];
export type ServiceSlug = ChatService['slug'];
export type ChatLink = {kind: 'page' | 'source' | 'image' | 'video'; href: string; label: string};
export type ChatDiagram = {title: string; steps: readonly string[]};
export type ChatReply = {text: string; links?: readonly ChatLink[]; diagram?: ChatDiagram; topic?: ServiceSlug};

const sources = {
  market: ['https://www.sba.gov/counseling/plan-your-business/', 'SBA · Market research and business planning', 'SBA · أبحاث السوق وتخطيط الأعمال'],
  analytics: ['https://support.google.com/analytics/answer/10917952', 'Google Analytics · Campaign link tracking', 'Google Analytics · تتبع روابط الحملات'],
  ads: ['https://support.google.com/google-ads/answer/1722022', 'Google Ads · Conversion measurement', 'Google Ads · قياس التحويلات'],
  store: ['https://developers.google.com/search/docs/specialty/ecommerce/how-to-launch-an-ecommerce-website', 'Google Search Central · Launching an online store', 'Google Search Central · إطلاق متجر إلكتروني'],
  seo: ['https://developers.google.com/search/docs/fundamentals/seo-starter-guide', 'Google Search Central · SEO starter guide', 'Google Search Central · دليل تحسين الظهور في البحث'],
  access: ['https://web.dev/learn/accessibility', 'web.dev · Web accessibility', 'web.dev · إتاحة استخدام المواقع'],
  profile: ['https://www.linkedin.com/help/linkedin/answer/a554351/create-a-good-linkedin-profile', 'LinkedIn · Building a professional profile', 'LinkedIn · بناء الملف المهني'],
  events: ['https://www.eventbrite.com/resources/event-planning/checklist/', 'Eventbrite · Event planning checklist', 'Eventbrite · قائمة تخطيط الفعاليات'],
} as const;

const sourceKeys: Record<ServiceSlug, readonly (keyof typeof sources)[]> = {
  'social-media-management': ['analytics'], 'personal-branding': ['profile'], 'market-research-analysis': ['market'], branding: ['market'],
  'media-buying': ['ads', 'analytics'], 'outdoor-advertising': ['analytics'], 'corporate-events': ['events'],
  'ecommerce-consulting': ['store', 'analytics'], 'management-consulting': ['market'],
  'ecommerce-website-development': ['store', 'access'], 'company-websites-landing-pages': ['seo', 'access'],
};

const videos = {
  brand: ['amc-01-brand-architecture', 'Studio video · Brand architecture', 'فيديو الاستوديو · بنية العلامة'],
  type: ['amc-02-kinetic-typography', 'Studio video · Bilingual typography', 'فيديو الاستوديو · الخطوط ثنائية اللغة'],
  outdoor: ['amc-03-outdoor-campaign', 'Studio video · Outdoor campaign direction', 'فيديو الاستوديو · إخراج الحملات الخارجية'],
  web: ['amc-04-web-3d', 'Studio video · Interactive web experiences', 'فيديو الاستوديو · تجارب الويب التفاعلية'],
} as const;

const videoKeys: Partial<Record<ServiceSlug, keyof typeof videos>> = {
  branding: 'brand', 'personal-branding': 'brand', 'social-media-management': 'type',
  'outdoor-advertising': 'outdoor', 'company-websites-landing-pages': 'web', 'ecommerce-website-development': 'web',
};

export function serviceLink(service: ChatService, locale: Locale): ChatLink {
  return {kind: 'page', href: `/${locale}/services/${service.slug}`, label: service[locale]};
}

export function learningLinks(service: ChatService, locale: Locale): ChatLink[] {
  return sourceKeys[service.slug].map(key => {
    const [href, en, ar] = sources[key];
    return {kind: 'source', href, label: locale === 'ar' ? ar : en};
  });
}

export function imageLink(service: ChatService, locale: Locale): ChatLink {
  return {kind: 'image', href: `/studio/services/${service.pillar}.webp`, label: locale === 'ar' ? 'صورة توضيحية من الاستوديو' : 'Studio illustration'};
}

export function videoLinks(locale: Locale, service?: ChatService): ChatLink[] {
  const key = service && videoKeys[service.slug];
  const selected = key ? [videos[key]] : service ? [] : Object.values(videos);
  return selected.map(([file, en, ar]) => ({kind: 'video', href: `/studio/monitor/videos/${file}.mp4`, label: locale === 'ar' ? ar : en}));
}
