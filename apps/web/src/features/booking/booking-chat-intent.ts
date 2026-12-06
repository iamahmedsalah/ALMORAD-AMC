import {services} from '@amc/shared';
import {hasPrivateBookingLink, isPersonalBookingQuestion} from '@amc/shared/chat';
import {addDays, businessDate} from './helpers';

export type BookingChatHint = {
  serviceSlug?: (typeof services)[number]['slug'];
  meetingType?: 'ONLINE' | 'IN_PERSON';
  date?: string | number;
};

const digits = '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹';
const normalize = (input: string) => input.toLowerCase().normalize('NFKD').replace(/\p{M}|ـ/gu, '')
  .replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[٠-٩۰-۹]/g, digit => String(digits.indexOf(digit) % 10))
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const bookAr = /(?:^| )(?:[انت]?حجز(?:لي| لنا)?|جدول(?: لي)? اجتماع|(?:عايز|عاوزه|عاوز|عايزه|محتاج|محتاجه) (?:معاد|ميعاد|موعد|استشاره))(?: |$)/u;
const bookEn = /(?:^| )(?:book|schedule|reserve|set up|(?:i|we) (?:want|need|would like))(?: [\p{L}\p{N}]+){0,6} (?:meeting|appointment|consultation|call|time|slot)(?: |$)/u;
const scheduling = /^(?:booking|book online|book for (?:today|tomorrow))$/u;
const support = /(?:^| )(?:الغاء|الغي|الغا|تغيير|شكوي|مشكله|مش شغال|مش عايز|مش عاوز|لا تحجز|استفسار عن الحجز|cancel|reschedule|change my|problem|issue|not working|do not|don t)(?: |$)/u;

const serviceAliases = {
  'social-media-management': ['سوشيال ميديا', 'social media'],
  'personal-branding': ['براند شخصي', 'personal brand'],
  'market-research-analysis': ['ابحاث السوق', 'market research'],
  branding: ['هوية بصرية', 'الهوية البصرية', 'هوية تجارية', 'الهوية التجارية', 'branding'],
  'media-buying': ['اعلانات ممولة', 'paid ads', 'media buying'],
  'outdoor-advertising': ['اعلانات طرق', 'outdoor advertising'],
  'corporate-events': ['تنظيم فعاليات', 'corporate events'],
  'ecommerce-consulting': ['استشارات تجارة الكترونية', 'ecommerce consulting'],
  'management-consulting': ['استشارات ادارية', 'management consulting'],
  'ecommerce-website-development': ['انشاء متجر', 'ecommerce website'],
  'company-websites-landing-pages': ['موقع شركة', 'ويب سايت', 'صفحة هبوط', 'company website', 'landing page'],
} satisfies Record<NonNullable<BookingChatHint['serviceSlug']>, string[]>;

const matchTerms = services.map(service => ({slug: service.slug, terms: [service.ar, service.en, ...serviceAliases[service.slug]].map(normalize)}));

export function bookingChatHint(message: string): BookingChatHint | undefined {
  if (hasPrivateBookingLink(message) || isPersonalBookingQuestion(message)) return undefined;
  const words = normalize(message);
  if (support.test(words) || !(bookAr.test(words) || bookEn.test(words) || scheduling.test(words))) return undefined;

  const terms = matchTerms.filter(({terms}) => terms.some(term => ` ${words} `.includes(` ${term} `)));
  const online = /(?:^| )(?:online|virtual|اونلاين|اون لاين|ان لاين|عبر الانترنت|عن بعد)(?: |$)/u.test(words);
  const inPerson = /(?:^| )(?:in person|at (?:the|your) office|في المكتب|في المقر|حضوري|وجها لوجه)(?: |$)/u.test(words);
  const date = words.match(/(?:^| )(\d{4}) (\d{2}) (\d{2})(?: |$)/u)?.slice(1).join('-')
    ?? (/(?:^| )(?:بعد بكره|بعد غد|day after tomorrow)(?: |$)/u.test(words) ? 2
      : /(?:^| )(?:بكره|بكرا|غدا|غد|tomorrow)(?: |$)/u.test(words) ? 1
        : /(?:^| )(?:النهارده|اليوم|today)(?: |$)/u.test(words) ? 0 : undefined);
  return {serviceSlug: terms.length === 1 ? terms[0]?.slug : undefined, meetingType: online === inPerson ? undefined : online ? 'ONLINE' : 'IN_PERSON', date};
}

export function bookingChatDate(date: BookingChatHint['date'], timezone: string, lookaheadDays: number, now?: Date) {
  const today = businessDate(timezone, now);
  const last = addDays(today, lookaheadDays);
  const requested = typeof date === 'number' ? addDays(today, date) : date;
  if (!requested || requested < today || requested > last) return today;
  const instant = new Date(requested + 'T12:00:00Z');
  return Number.isNaN(instant.getTime()) || instant.toISOString().slice(0, 10) !== requested ? today : requested;
}
