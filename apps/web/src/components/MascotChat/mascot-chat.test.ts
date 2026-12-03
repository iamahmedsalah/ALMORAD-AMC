import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { services } from '@amc/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import robots from '../../app/robots';
import sitemap from '../../app/sitemap';
import { MascotChat, type ChatHistoryItem } from './MascotChat';
import { ChatAttachments } from './ChatAttachments';
import { PublicMascotChat } from './PublicMascotChat';
import { buildLocalBotReply } from './local-chat';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../..');

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('MascotChat ("بوب" / "Bob") and light-mode eyebrow theming', () => {
  it('renders SSR-safely in Arabic ("بوب") and English ("Bob") with unique clipPath IDs and mc-brow eyebrows', () => {
    const htmlAr = renderToStaticMarkup(createElement(MascotChat, {dir: 'rtl', side: 'left', onSend: async () => 'ok'}));
    const htmlEn = renderToStaticMarkup(createElement(MascotChat, {dir: 'ltr', botName: 'Bob', onSend: async () => 'ok'}));
    expect(renderToStaticMarkup(createElement(PublicMascotChat, {locale: 'ar'}))).toBe('');

    expect(htmlAr).toContain('>بوب<');
    expect(htmlAr).toContain('data-side="left"');
    expect(htmlAr).toContain('data-theme="light"');
    expect(htmlAr).toContain('data-variant="cream"');
    expect(htmlAr).toContain('aria-hidden="true"');
    expect(htmlAr).toContain('inert=""');
    expect(htmlAr).toContain('class="brow brow-l"');
    expect(htmlAr).toContain('class="brow brow-r"');
    expect(htmlAr).toContain('class="mc-brow"');

    expect(htmlEn).toContain('>Bob<');
    expect(htmlEn).toContain('data-side="right"');

    const dualHtml = renderToStaticMarkup(
      createElement(
        'div',
        null,
        createElement(MascotChat, { onSend: async () => 'ok' }),
        createElement(MascotChat, { onSend: async () => 'ok' })
      )
    );
    const clipIds = [...dualHtml.matchAll(/<clipPath id="([^"]+)"/g)].map((m) => m[1]);
    expect(clipIds.length).toBe(6);
    expect(new Set(clipIds).size).toBe(6);
  });

  it('defines high-contrast navy eyebrows (--c-brow: #062247) in cream/light mode', () => {
    const css = readFileSync(
      resolve(REPO_ROOT, 'apps/web/src/components/MascotChat/mascot-chat.css'),
      'utf8'
    );
    expect(css).toMatch(/--c-brow:\s*#f6edd7/);
    expect(css).toMatch(/\.mc\[data-variant='cream'\][\s\S]*?--c-brow:\s*#062247/);
    expect(css).toMatch(/\.mc\s+\.mc-brow\s*\{[\s\S]*?fill:\s*var\(--c-brow\)/);
  });

  it('returns truthful bilingual local replies without fabricated pricing', () => {
    expect(buildLocalBotReply('اسمك اية', 'ar').text).toContain('بوب');
    expect(buildLocalBotReply('خدماتكم', 'ar').links?.[0]?.href).toBe('/ar/services');
    expect(buildLocalBotReply('كم الأسعار؟', 'ar').links?.[0]?.href).toBe('/ar/booking');
    expect(buildLocalBotReply('عنوان المكتب', 'ar').links?.[0]?.href).toBe('/ar/contact');

    expect(buildLocalBotReply('Who are you?', 'en').text).toContain('Bob');
    expect(buildLocalBotReply('What services do you offer?', 'en').links?.[0]?.href).toBe('/en/services');
    expect(buildLocalBotReply('Book a consultation', 'en').links?.[0]?.href).toBe('/en/booking');
    expect(buildLocalBotReply('Office address', 'en').links?.[0]?.href).toBe('/en/contact');
  });

  it.each(services)('returns the canonical $slug detail in both languages', service => {
    for (const locale of ['ar', 'en'] as const) {
      const answer = buildLocalBotReply(service[locale], locale);
      expect(answer.topic).toBe(service.slug);
      expect(answer.links?.[0]?.href).toBe(`/${locale}/services/${service.slug}`);
      expect(answer.text).toContain('•');
    }
  });

  it('handles a booking question in Egyptian Arabic and contextual resource requests', () => {
    const booking = buildLocalBotReply('طب ممكن تحجزلي معاد ولا صعب', 'ar');
    expect(booking.links?.[0]?.href).toBe('/ar/booking');
    expect(booking.text).not.toContain('التكلفة');

    const service = buildLocalBotReply('محتاج لوجو وهوية بصرية', 'ar');
    const resources = buildLocalBotReply('عايز خطوات الشغل وصور وفيديو ومصادر', 'ar', service.topic);
    expect(resources.diagram?.steps).toHaveLength(3);
    expect(resources.links?.map(link => link.kind)).toEqual(['page', 'source', 'image', 'video']);
    for (const link of resources.links?.filter(link => link.kind === 'image' || link.kind === 'video') ?? []) {
      expect(readFileSync(resolve(REPO_ROOT, `apps/web/public${link.href}`)).length).toBeGreaterThan(0);
    }
  });

  it('plays along in Arabic and English and keeps the active service during a joke', () => {
    const reply = buildLocalBotReply('ولا يا بوب يا شات بوت 😂', 'ar', 'branding');
    expect(reply).toEqual({text: 'أيوه يا معلم، بوب معاك 😄 قولّي، إيه الحكاية؟', topic: 'branding'});
    expect(buildLocalBotReply('وريني الخطوات', 'ar', reply.topic).diagram?.steps).toHaveLength(3);
    expect(buildLocalBotReply('قول نكتة يا بوب', 'ar').text).toContain('رجع بخط عريض');
    expect(buildLocalBotReply('ههههه', 'ar').text).toContain('ضحكتني');
    expect(buildLocalBotReply('Hey chatbot!', 'en').text).toContain('Bob reporting for duty');
    expect(buildLocalBotReply('Tell me a joke', 'en').text).toContain('get bold');
  });

  it('keeps inquiry details under playful phrasing and a direct tone for reported problems', () => {
    const booking = buildLocalBotReply('ولا يا بوب، ممكن احجز معاد؟', 'ar');
    expect(booking.text).toMatch(/^معاك يا معلم 😄\n\nتقدر تفتح صفحة الحجز/);
    expect(booking.links?.[0]?.href).toBe('/ar/booking');

    const service = buildLocalBotReply('يا شات بوت، وريني خطوات الهوية البصرية', 'ar');
    expect(service.diagram?.steps).toHaveLength(3);
    expect(service.links?.[0]?.href).toBe('/ar/services/branding');

    const complaint = buildLocalBotReply('يا شات بوت الحجز مش شغال', 'ar');
    expect(complaint.text).not.toContain('😄');
    expect(complaint.links?.some(link => link.href === '/ar/contact')).toBe(true);
    expect(buildLocalBotReply('تحجزلي معاد ولا صعب؟', 'ar').text).not.toContain('😄');
  });

  it.each(['ar', 'en'] as const)('rotates joke replies in %s and reuses the least recent joke after all six', locale => {
    const history: ChatHistoryItem[] = [];
    const prompts = locale === 'ar' ? ['قول نكتة', 'هات واحدة كمان'] : ['Tell me a joke', 'Another one'];
    const replies = Array.from({length: 7}, (_, index) => {
      const prompt = prompts[index ? 1 : 0]!;
      history.push({role: 'user', content: prompt});
      const reply = buildLocalBotReply(prompt, locale, 'branding', history);
      expect(reply.topic).toBe('branding');
      expect(reply.links).toBeUndefined();
      history.push({role: 'assistant', content: reply.text});
      return reply.text;
    });

    expect(new Set(replies.slice(0, 6)).size).toBe(6);
    expect(replies[6]).toBe(replies[0]);
    expect(buildLocalBotReply(prompts[1]!, locale).links?.[0]?.href).toBe(`/${locale}/services`);
  });

  it('varies playful openings while preserving booking links and recognizes compliments separately', () => {
    const prompt = 'ولا يا بوب، ممكن احجز معاد؟';
    const first = buildLocalBotReply(prompt, 'ar');
    const second = buildLocalBotReply(prompt, 'ar', undefined, [{role: 'assistant', content: first.text}]);
    expect(second.text).not.toBe(first.text);
    expect(second.text.split('\n\n')[1]).toBe(first.text.split('\n\n')[1]);
    expect(second.links).toEqual(first.links);

    const compliment = buildLocalBotReply('You nailed it Bob!', 'en', 'branding');
    expect(compliment.text).toContain('Thanks');
    expect(compliment.topic).toBe('branding');
    expect(compliment.links).toBeUndefined();
  });

  it('renders accessible new-tab attachments and a text alternative for the workflow', () => {
    const reply = buildLocalBotReply('خطوات عمل الهوية البصرية وصور وفيديو ومصادر', 'ar');
    const html = renderToStaticMarkup(createElement(ChatAttachments, {reply, ar: true}));
    expect(html).toContain('href="/ar/services/branding" target="_blank" rel="noopener noreferrer"');
    expect(html).toContain('يفتح في تبويب جديد');
    expect(html).toContain('/studio/services/marketing.webp');
    expect(html).toContain('amc-01-brand-architecture.mp4');
    expect(html).toContain('<ol>');
    expect(html).toContain('خطوات العمل');
  });
});

describe('Google Search Console robots and sitemap rules', () => {
  it('disallows /ops and /health in robots.txt and includes /en/booking and /ar/booking in sitemap.xml when published', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://almorad-amc.com');
    vi.stubEnv('NEXT_PUBLIC_CONTENT_APPROVED', 'true');

    const robotsConfig = robots();
    const rules = Array.isArray(robotsConfig.rules) ? robotsConfig.rules : [robotsConfig.rules];
    const wildcardRule = rules.find((r) => r.userAgent === '*');
    expect(wildcardRule?.disallow).toEqual([
      '/staff',
      '/*/staff',
      '/*/booking/manage',
      '/api',
      '/ops',
      '/health',
    ]);

    const entries = sitemap();
    const urls = entries.map((e) => e.url);
    expect(urls).toContain('https://almorad-amc.com/en/booking');
    expect(urls).toContain('https://almorad-amc.com/ar/booking');
    expect(urls).not.toContain('https://almorad-amc.com/en/booking/manage');
  });
});
