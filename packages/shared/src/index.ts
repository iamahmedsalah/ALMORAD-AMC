import {z} from 'zod';
export const locales = ['en', 'ar'] as const;
export type Locale = (typeof locales)[number];
export const localeSchema = z.enum(locales);
export const chatbotSettingsResponse = z.object({
  enabled: z.boolean(),
  headerImage: z.uuid().optional()
}).strict();
export const chatbotSettingsInput = z.object({enabled: z.boolean()}).strict();
export const roles = ['RECEPTIONIST', 'MANAGER', 'ADMIN'] as const;
export type StaffRole = (typeof roles)[number];
export const permissions = ['appointments:read', 'appointments:write', 'appointments:assign', 'appointments:delete', 'inquiries:read', 'analytics:read', 'settings:write', 'staff:manage', 'blog:write', 'blog:review', 'blog:publish', 'blog:delete'] as const;
export type Permission = (typeof permissions)[number];
export function can(role: StaffRole, permission: Permission): boolean {
  if(role==='ADMIN')return true;
  if(permission==='blog:write')return role==='MANAGER'||role==='RECEPTIONIST';
  if(permission==='blog:review')return role==='MANAGER';
  if(role==='MANAGER')return permission==='appointments:read'||permission==='appointments:write';
  return role==='RECEPTIONIST'&&['appointments:read','appointments:write','appointments:assign','inquiries:read'].includes(permission);
}
// Shared validation boundary for bilingual contact forms with production-grade email verification.
export const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
export const phoneRegex = /^\+?[0-9\s\-()]{7,25}$/;

export const inquirySchema = z.object({
  locale: localeSchema,
  name: z.string().trim().min(2, {message: 'Name must be at least 2 characters'}).max(120, {message: 'Name cannot exceed 120 characters'}),
  email: z.string().trim().toLowerCase().regex(emailRegex, {message: 'Please provide a valid email address'}).max(254),
  phone: z.string().trim().regex(phoneRegex).max(40).optional().or(z.literal('')),
  message: z.string().trim().min(10, {message: 'Message must be at least 10 characters'}).max(2000, {message: 'Message cannot exceed 2000 characters'})
});

export const contactSubmissionSchema = inquirySchema.extend({
  consent: z.literal(true, {message: 'Consent is required'}),
  website: z.string().max(200).default(''),
  idempotencyKey: z.uuid()
}).strict();
export const pillars = [
  {id: 'marketing', en: 'Marketing', ar: 'التسويق'},
  {id: 'advertising', en: 'Advertising', ar: 'الإعلان'},
  {id: 'consulting', en: 'Consulting', ar: 'الاستشارات'},
  {id: 'web-development', en: 'Web Development', ar: 'تطوير المواقع'}
] as const;
export const services = [
  {slug: 'social-media-management', pillar: 'marketing', en: 'Social Media Management', ar: 'إدارة منصات التواصل الاجتماعي'},
  {slug: 'personal-branding', pillar: 'marketing', en: 'Personal Branding', ar: 'بناء العلامة الشخصية'},
  {slug: 'market-research-analysis', pillar: 'marketing', en: 'Market Research & Analysis', ar: 'أبحاث السوق وتحليلها'},
  {slug: 'branding', pillar: 'marketing', en: 'Branding', ar: 'بناء الهوية والعلامة التجارية'},
  {slug: 'media-buying', pillar: 'advertising', en: 'Media Buying', ar: 'شراء المساحات الإعلانية'},
  {slug: 'outdoor-advertising', pillar: 'advertising', en: 'Billboards & Outdoor Advertising', ar: 'اللوحات والإعلانات الخارجية'},
  {slug: 'corporate-events', pillar: 'advertising', en: 'Corporate Events', ar: 'فعاليات الشركات'},
  {slug: 'ecommerce-consulting', pillar: 'consulting', en: 'E-commerce Consulting', ar: 'استشارات التجارة الإلكترونية'},
  {slug: 'management-consulting', pillar: 'consulting', en: 'Management Consulting', ar: 'الاستشارات الإدارية'},
  {slug: 'ecommerce-website-development', pillar: 'web-development', en: 'E-commerce Websites', ar: 'مواقع التجارة الإلكترونية'},
  {slug: 'company-websites-landing-pages', pillar: 'web-development', en: 'Company Websites & Landing Pages', ar: 'مواقع الشركات وصفحات الهبوط'}
] as const;

// Editorial tags do not create service pages or bookable appointments.
export const articleOnlyServices = [
  {slug:'tailored-package',en:'Tailored Package',ar:'باقة مخصصة'},
  {slug:'media-production',en:'Media Production',ar:'الإنتاج الإعلامي'},
  {slug:'marketing-consulting',en:'Marketing Consulting',ar:'استشارات التسويق'}
] as const;
export const articleServices=[...services,...articleOnlyServices];
const articleTopics:ReadonlySet<string>=new Set([
  'branding','tailored-package','social-media-management','personal-branding',
  'media-production','ecommerce-consulting','marketing-consulting'
]);
export const articleCategories=[
  ...pillars,
  ...articleServices.filter(item=>articleTopics.has(item.slug)).map(({slug,en,ar})=>({id:slug,en,ar}))
];

export * from './booking.js';
export * from './banner.js';
export * from './calendar.js';
export * from './office.js';


export * from './staff.js';
