import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import type { BlogCard, BlogDocument } from '@amc/shared/blog';
import { ArticleBody, ArticleToc } from './article-body';
import { LatestInsights, StoryGrid } from './cards';

vi.mock('@/i18n/navigation', () => ({ Link: 'a' }));
vi.mock('@/components/ui/solar-icon', () => import('../../components/ui/solar-icon'));

function card(index: number): BlogCard {
  return {
    id: String(index), locale: 'ar', title: `عنوان ${index}`, slug: `عنوان-${index}`,
    summary: 'ملخص تجريبي', pillar: 'marketing', author: 'فريق الاختبار', minutes: 5, featured: index === 0,
    publishedAt: '2026-12-20T08:00:00.000Z', updatedAt: '2026-12-20T08:00:00.000Z',
    coverId: '', coverAlt: '',
  };
}

it.each([0, 1, 2, 3])('renders exactly %i stories on the landing page without an empty slot', count => {
  const items = Array.from({ length: count }, (_, index) => card(index));
  const html = renderToStaticMarkup(createElement(LatestInsights, { locale: 'ar', items }));
  expect(html).toContain('id="latest-insights"');
  expect(html).toContain('href="/insights"');
  if (!count) return expect(html).toContain('لا توجد مقالات منشورة');
  expect(html.match(/<article\b/g)).toHaveLength(count);
  expect(html.match(/data-lead="true"/g)).toHaveLength(1);
  expect(html).toContain(`href="/insights/${encodeURIComponent(items[0]!.slug)}"`);
  expect(html).not.toContain('<img');
});

it('counts the lead among nine results and only highlights it on page one', () => {
  const items = Array.from({ length: 9 }, (_, index) => card(index));
  for (const firstPage of [true, false]) {
    const html = renderToStaticMarkup(createElement(StoryGrid, { items, firstPage }));
    expect(html.match(/<article\b/g)).toHaveLength(9);
    expect(html.includes('data-lead="true"')).toBe(firstPage);
    expect(html.match(/id="story-0"/g)).toHaveLength(1);
  }
});

it('escapes text and rejects unsafe links and external image sources in articles', () => {
  const content: BlogDocument = { type: 'doc', content: [
    { type: 'paragraph', content: [
      { type: 'text', text: '<script>', marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }] },
      { type: 'text', text: 'Read', marks: [{ type: 'link', attrs: { href: '/en/services' } }] },
    ] },
    { type: 'image', attrs: { src: 'https://example.invalid/image.jpg' } },
  ] };
  const html = renderToStaticMarkup(createElement(ArticleBody, { content }));
  expect(html).toContain('&lt;script&gt;');
  expect(html).toContain('href="/en/services"');
  expect(html).not.toMatch(/javascript:|<img/);
});

it('aligns the table of contents with heading IDs and separates private preview media', () => {
  const id = '00000000-0000-4000-8000-000000000001';
  const content: BlogDocument = { type: 'doc', content: [
    { type: 'image', attrs: { src: `/media/insights/${id}`, alt: 'مثال' } },
    ...[2, 3, 2].map(level => ({ type: 'heading', attrs: { level }, content: [{ type: 'text', text: 'عنوان' }] })),
  ] };
  const toc = renderToStaticMarkup(createElement(ArticleToc, { content, locale: 'ar' }));
  const html = renderToStaticMarkup(createElement(ArticleBody, { content }));
  const preview = renderToStaticMarkup(createElement(ArticleBody, { content, preview: true }));
  for (const index of [1, 2, 3]) {
    expect(toc).toContain(`href="#section-${index}"`);
    expect(html).toContain(`id="section-${index}"`);
  }
  expect(html).toContain(`src="/media/insights/${id}"`);
  expect(preview).toContain(`src="/api/staff/insights/image?id=${id}"`);
});
