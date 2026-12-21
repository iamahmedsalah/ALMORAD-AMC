import { setRequestLocale } from 'next-intl/server';
import { hasLocale } from 'next-intl';
import { notFound } from 'next/navigation';
import { routing } from '@/i18n/routing';
import { Landing } from '@/features/marketing/landing';
import { getInsights, homepageArticleLimit } from '@/lib/server/insights';
import { copyFor } from '@/features/marketing/copy';
import { pageMetadata, siteOrigin } from '@/lib/seo/metadata';
import { routeSeo } from '@/lib/seo/keywords';
import {
  faqPageJsonLd,
  organizationJsonLd,
  serializeJsonLd,
  websiteJsonLd,
} from '@/lib/seo/jsonld';

export const revalidate = 120;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const seo = routeSeo('home', locale);
  return pageMetadata(locale, '', seo.title, seo.description, {
    absoluteTitle: seo.absoluteTitle,
    keywords: seo.keywords,
  });
}

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const origin = siteOrigin();
  const c = copyFor(locale);
  const org = organizationJsonLd(locale, origin);
  const faq = faqPageJsonLd(c.faq.items);
  const insights = await getInsights(locale, { limit: homepageArticleLimit });

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(org) }} />
      {origin && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(websiteJsonLd(origin)) }}
        />
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(faq) }} />
      <Landing locale={locale} insights={insights?.items ?? null} />
    </>
  );
}
