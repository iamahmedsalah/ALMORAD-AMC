import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import robots from '../../app/robots';
import sitemap from '../../app/sitemap';
import { MascotChat } from './MascotChat';
import { ChatAttachments } from './ChatAttachments';
import { PublicMascotChat } from './PublicMascotChat';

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

  it('renders accessible new-tab attachments and a text alternative for the workflow', () => {
    const reply = {
      text: 'خطوات عمل الهوية البصرية',
      links: [
        {kind: 'page' as const, href: '/ar/services/branding', label: 'الهوية البصرية'},
        {kind: 'image' as const, href: '/studio/services/marketing.webp', label: 'صورة توضيحية'},
        {kind: 'video' as const, href: '/studio/monitor/videos/amc-01-brand-architecture.mp4', label: 'بنية العلامة'},
      ],
      diagram: {title: 'خطوات العمل', steps: ['الاكتشاف', 'التصميم']},
    };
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
