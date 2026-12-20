import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import robots from '../../app/robots';
import sitemap from '../../app/sitemap';
import { MascotChat } from './MascotChat';
import { ChatAttachments } from './ChatAttachments';
import { PublicMascotChat } from './PublicMascotChat';
import {requestedMascotAction} from './mascot-actions';

afterEach(() => {
  vi.unstubAllEnvs();
});

it.each([
  ['يا مورا، ارمش!', 'blink'], ['Blink your eyes', 'blink'],
  ['ممكن تلوّحلي؟', 'wave'], ['Could you please wave at me, Mora?', 'wave'],
  ['لوّح بالإيدين الاتنين', 'wave2'], ['Wave with both hands', 'wave2'],
  ['مورا، نط شوية', 'jump'], ['Hop up, please!', 'jump'],
  ['ارقص يا مورا', 'dance'], ['ممكن ترقص؟', 'dance'], ['Show me a move', 'dance'],
  ['خد لفة', 'walk'], ['Mora, take a walk', 'walk'],
  ['يا بوب، ارمش!', 'blink'], ['Wave at me, Bob', 'wave'],
  ['احتفل معايا', 'cheer'], ['Celebrate with me', 'cheer'],
  ['اتمطّى', 'stretch'], ['Can you stretch your arms?', 'stretch'],
  ['هز كتافك', 'shrug'], ['Shrug your shoulders', 'shrug'],
  ['استخبى واطلع', 'peek'], ['Play peekaboo', 'peek'],
  ['بص يمين وشمال', 'look'], ['Look around', 'look'],
  ['Can you look at my booking?', undefined], ['ممكن احجز معاد؟', undefined],
  ['Can you dance at corporate events?', undefined], ['إيه خدمات تنظيم حفلات الرقص؟', undefined],
])('interprets %s as %s', (message, action) => {
  expect(requestedMascotAction(message)).toBe(action);
});

describe('MascotChat ("مورا" / "Mora") theme and artwork', () => {
  it('renders SSR-safely in Arabic ("مورا") and English ("Mora") with isolated SVG definitions', () => {
    const htmlAr = renderToStaticMarkup(createElement(MascotChat, {dir: 'rtl', side: 'left', onSend: async () => 'ok'}));
    const htmlEn = renderToStaticMarkup(createElement(MascotChat, {dir: 'ltr', theme: 'dark', onSend: async () => 'ok'}));
    expect(renderToStaticMarkup(createElement(PublicMascotChat, {locale: 'ar'}))).toBe('');

    expect(htmlAr).toContain('>مورا<');
    expect(htmlAr).toContain('data-side="left"');
    expect(htmlAr).toContain('data-theme="light"');
    expect(htmlAr).toContain('data-variant="navy"');
    expect(htmlAr).toContain('aria-hidden="true"');
    expect(htmlAr).toContain('inert=""');
    expect(htmlAr).toContain('class="brow brow-l"');
    expect(htmlAr).toContain('class="brow brow-r"');
    expect(htmlAr).toContain('class="pupil"');

    expect(htmlEn).toContain('>Mora<');
    expect(htmlEn).toContain('data-side="right"');
    expect(htmlEn).toContain('data-variant="orange"');

    const dualHtml = renderToStaticMarkup(
      createElement(
        'div',
        null,
        createElement(MascotChat, { onSend: async () => 'ok' }),
        createElement(MascotChat, { onSend: async () => 'ok' })
      )
    );
    const ids = [...dualHtml.matchAll(/<(?:clipPath|radialGradient|g) id="([^"]+)"/g)].map(m => m[1]);
    expect(ids).toHaveLength(10);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(dualHtml).toContain(`#${id}`);
    }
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
  it('disallows /ops and /health in robots.txt and includes /en/booking and /ar/booking in sitemap.xml when published', async () => {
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

    const entries = await sitemap();
    const urls = entries.map((e) => e.url);
    expect(urls).toContain('https://almorad-amc.com/en/booking');
    expect(urls).toContain('https://almorad-amc.com/ar/booking');
    expect(urls).not.toContain('https://almorad-amc.com/en/booking/manage');
  });
});
