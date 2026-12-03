import {z} from 'zod';
import {localeSchema, services, type Locale} from './index.js';

export const CHAT_MESSAGE_LIMIT = 500;
export const CHAT_HISTORY_LIMIT = 6;
export const CHAT_BODY_LIMIT = 8192;

export type ChatService = (typeof services)[number];
export type ServiceSlug = ChatService['slug'];
export const chatServiceSlug = z.enum(services.map(service => service.slug));
const chatMessage = z.string().max(CHAT_MESSAGE_LIMIT).trim().min(1);
const chatHistoryItem = z.strictObject({role: z.enum(['user', 'assistant']), content: chatMessage});

export const chatRequestSchema = z.strictObject({
  locale: localeSchema,
  message: chatMessage,
  history: z.array(chatHistoryItem).max(CHAT_HISTORY_LIMIT).default([]),
  topic: chatServiceSlug.optional(),
});

const chatLink = z.strictObject({
  kind: z.enum(['page', 'source', 'image', 'video']),
  href: z.string().max(512),
  label: z.string().max(160),
});
const chatDiagram = z.strictObject({
  title: z.string().max(100),
  steps: z.array(z.string().max(180)).min(2).max(6).readonly(),
});
export const chatReplySchema = z.strictObject({
  text: z.string().trim().min(1).max(1200),
  links: z.array(chatLink).max(8).readonly().optional(),
  diagram: chatDiagram.optional(),
  topic: chatServiceSlug.optional(),
});

export type ChatHistoryItem = z.infer<typeof chatHistoryItem>;
export type ChatRequest = z.infer<typeof chatRequestSchema>;
export type ChatLink = z.infer<typeof chatLink>;
export type ChatDiagram = z.infer<typeof chatDiagram>;
export type ChatReply = z.infer<typeof chatReplySchema>;

export function chatNavigation(locale: Locale) {
  return {
    services: {kind: 'page', href: `/${locale}/services`, label: locale === 'ar' ? 'استكشف الخدمات' : 'Explore services'},
    booking: {kind: 'page', href: `/${locale}/booking`, label: locale === 'ar' ? 'افتح صفحة الحجز' : 'Open booking'},
    contact: {kind: 'page', href: `/${locale}/contact`, label: locale === 'ar' ? 'اتصل بنا' : 'Contact us'},
  } satisfies Record<string, ChatLink>;
}
