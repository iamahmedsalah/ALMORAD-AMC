import {officeAddress, services, type Locale} from '@amc/shared';
import {chatNavigation, hasPrivateBookingLink, type ChatLink, type ChatRequest, type ServiceSlug} from '@amc/shared/chat';
import {briefFor, serviceDetailFor} from '@amc/shared/service-content';
import {imageLink, learningLinks, serviceLink, videoLinks} from './chat-resources.js';

const aliases: Record<ServiceSlug, string> = {
  'social-media-management': 'social media|socials|instagram|facebook|tiktok|content calendar|community management|سوشيال ميديا|السوشيال|سوشيال|إدارة المحتوى|تواصل اجتماعي|وسائل التواصل|انستجرام|فيسبوك|تيك توك',
  'personal-branding': 'personal brand|professional profile|linkedin|thought leadership|علامة شخصية|هوية شخصية|البراند الشخصي|براند شخصي|لينكد إن|لينكد ان',
  'market-research-analysis': 'market research|competitor analysis|customer interviews|market analysis|أبحاث السوق|دراسة السوق|تحليل السوق|تحليل المنافسين|مقابلات العملاء|استبيان',
  branding: 'brand identity|visual identity|brand strategy|logo|rebrand|هوية بصرية|الهوية البصرية|هوية تجارية|الهوية التجارية|تصميم هوية|هوية|لوجو|شعار|براندنج|براندينج',
  'media-buying': 'paid ads|paid media|google ads|meta ads|ad budget|حملات ممولة|إعلانات ممولة|إعلان ممول|شراء مساحات|ميديا باينج|ميديا باينغ|إعلانات جوجل|ميزانية الإعلان',
  'outdoor-advertising': 'outdoor advertising|outdoor ads|billboards|billboard|ooh|إعلانات طرق|إعلانات الطرق|إعلان طرق|إعلانات خارجية|الإعلانات الخارجية|لوحات|لوحة إعلانية|بيلبورد',
  'corporate-events': 'corporate event|event|events|conference|فعالية|فعاليات|ايفنت|إيفنت|ايفنتات|مؤتمر|تنظيم حدث',
  'ecommerce-consulting': 'ecommerce audit|ecommerce consultancy|online store audit|store sales|increase sales|existing store|متجري|تحسين متجر|تحسين المتجر|مبيعات المتجر|زيادة مبيعات|استشارة متجر|استشارة تجارة إلكترونية|متجر موجود',
  'management-consulting': 'management consultancy|business processes|operations consulting|kpi|استشارة إدارية|إدارة الشركات|تحسين العمليات|توزيع الأدوار|مؤشرات الأداء',
  'ecommerce-website-development': 'ecommerce website|ecommerce store|online store|shopify|checkout|sell online|متجر إلكتروني|متاجر إلكترونية|إنشاء متجر|بناء متجر|تصميم متجر|تطوير متجر|متجر اونلاين|شوبيفاي|سلة الشراء|ابيع اونلاين',
  'company-websites-landing-pages': 'company website|business website|landing page|website|web design|web development|موقع شركة|موقع للشركة|موقع إلكتروني|تصميم موقع|تطوير موقع|ويب سايت|صفحة هبوط|صفحات هبوط|لاندنج بيدج|سيو',
};

function normalize(value: string) {
  return value.toLowerCase().normalize('NFKD').replace(/\p{M}|ـ/gu, '')
    .replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/e[ -]?commerce/g, 'ecommerce')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

const directBookingRequests = new Set([
  'حجز', 'الحجز', 'صفحة الحجز', 'افتح صفحة الحجز', 'حجز اجتماع', 'حجز موعد', 'حجز استشارة',
  'احجز', 'احجزلي', 'احجزلي معاد', 'احجزلي موعد', 'عايز احجز', 'عايزة احجز', 'ممكن احجز',
  'عايز احجز اجتماع', 'عايز احجز استشارة', 'ممكن احجز اجتماع', 'ممكن احجز معاد', 'ممكن تحجزلي معاد',
  'ازاي احجز', 'ازاي احجز اجتماع',
  'booking', 'open booking', 'book a meeting', 'book an appointment', 'book a consultation',
  'schedule a meeting', 'can you book me a meeting', 'how do i book a meeting', 'i want to book a meeting',
].map(normalize));

export function isDirectBookingRequest(message: string) {
  return directBookingRequests.has(normalize(message));
}

function contains(text: string, term: string) {
  const padded = ' ' + text + ' ';
  return padded.includes(' ' + term + ' ')
    || (/^\p{Script=Arabic}/u.test(term) && padded.includes(' و' + term + ' '));
}

const comparison = /(?:^| )(?:vs|versus|compare|comparing|difference|recommend|recommendation|which|should i|better|افضل|الافضل|فرق|الفرق|مقارنه|قارن|تنصح|تنصحني|ترشح|ترشحلي|اختار|انهي|انسب)(?: |$)/u;
const pricing = /(?:^| )(?:prices?|pricing|cost|quote|how much|سعر|السعر|اسعار|الاسعار|تكلفه|التكلفه|بكام|بتكلف|عرض سعر)(?: |$)/u;
const booking = /(?:^| )(?:book|booking|appointment|reschedule|available times|available slots|حجز|الحجز|احجز|احجزلي|نحجز|تحجز|تحجزلي|موعد|معاد|ميعاد|مواعيد)(?: |$)/u;
const complaint = /(?:^| )(?:complaint|not working|broken|failed|something went wrong|شكوي|الشكوي|مش شغال|مش شغاله|فشل|فيه مشكله)(?: |$)/u;

const privateLink = /(?:\b(?:https?:\/\/|www\.)|\/\/[a-z0-9]|\/(?:ar|en|staff|api|booking|studio)\/)[^\s<>"\u060c\u061b\u061f]+/giu;
const email = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/gu;
const phone = /\+?\(?\p{Nd}(?:[\p{Nd}().\u00a0 -]*\p{Nd}){6,}(?!\p{Nd})/gu;
const credential = /\b(?:AIza[\w-]{20,}|eyJ[\w-]{12,}\.[\w-]+\.[\w-]+)\b|(?:api[_ -]?key|token|password|secret|رمز الحجز|كود الحجز|كلمة السر)\s*[:=]?\s*[a-z0-9_-]{6,}/giu;

export function redactChatText(text: string) {
  if (hasPrivateBookingLink(text)) return '[redacted]';
  return text.replace(privateLink, '[redacted]').replace(email, '[redacted]')
    .replace(phone, '[redacted]').replace(credential, '[redacted]');
}

const searchIndex = services.map(service => {
  const terms = new Set([service.ar, service.en, ...aliases[service.slug].split('|')].map(normalize));
  const keywords = new Set((['ar', 'en'] as const).flatMap(locale =>
    [...briefFor(service.slug, locale).areas, serviceDetailFor(service.slug, locale).question]
      .flatMap(value => normalize(value).split(' ').filter(word => word.length > 4))));
  return {service, terms, keywords};
});

const catalogue = Object.fromEntries((['ar', 'en'] as const).map(locale => [locale, buildCatalogue(locale)])) as
  Record<Locale, ReturnType<typeof buildCatalogue>>;

function buildCatalogue(locale: Locale) {
  return services.map(service => {
    const detail = serviceDetailFor(service.slug, locale);
    const resources = [
      ['page', serviceLink(service, locale)],
      ['image', imageLink(service, locale)],
      ...learningLinks(service, locale).map((link, index) => ['source-' + (index + 1), link] as const),
      ...videoLinks(locale, service).map((link, index) => ['video-' + (index + 1), link] as const),
    ] as const;
    return {
      slug: service.slug, name: service[locale], brief: briefFor(service.slug, locale), detail,
      workflowId: service.slug + ':workflow',
      resources: resources.map(([id, link]) => ({id: service.slug + ':' + id, link})),
    };
  });
}

export function buildChatContext(request: ChatRequest) {
  const message = redactChatText(request.message);
  const question = normalize(message);
  const words = new Set(question.split(' '));
  const matches = searchIndex.map(({service, terms, keywords}) => {
    const exact = Math.max(0, ...Array.from(terms, term => contains(question, term) ? term.length : 0));
    const related = Array.from(words).filter(word => keywords.has(word)).length;
    const score = exact > 0 ? 100 + exact + related : related >= 2 ? related : 0;
    return {slug: service.slug, score};
  }).filter(item => item.score > 0).sort((a, b) => b.score - a.score);
  const topics = new Set(matches.slice(0, request.topic ? 2 : 3).map(item => item.slug));
  if (request.topic) topics.add(request.topic);
  const entries = Array.from(topics, slug => catalogue[request.locale].find(entry => entry.slug === slug)!);
  const generalResources = new Map<string, ChatLink>(Object.entries(chatNavigation(request.locale)));
  for (const [index, link] of videoLinks(request.locale).entries()) {
    generalResources.set('studio-video-' + (index + 1), link);
  }
  const resources = new Map(generalResources);
  for (const entry of entries) for (const {id, link} of entry.resources) resources.set(id, link);
  const thinking = comparison.test(question) ? 'medium' : 'minimal';
  const requiredIntent = complaint.test(question) ? 'support' : pricing.test(question) ? 'pricing' : booking.test(question) ? 'booking' : undefined;

  return {
    entries, resources, thinking, requiredIntent,
    reference: {
      locale: request.locale, previousTopic: request.topic, requiredIntent,
      officeAddress: officeAddress[request.locale],
      serviceNames: catalogue[request.locale].map(({slug, name}) => ({slug, name})),
      services: entries.map(({resources, ...entry}) => ({
        ...entry, resourceIds: resources.map(({id, link}) => ({id, title: link.label})),
      })),
      resourceIds: Array.from(generalResources, ([id, link]) => ({id, title: link.label})),
    },
    conversation: {
      message,
      history: request.history.map(({role, content}) => ({role, content: redactChatText(content)})),
    },
  } as const;
}
