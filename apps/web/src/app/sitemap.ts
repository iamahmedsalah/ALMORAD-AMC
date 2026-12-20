import type { MetadataRoute } from 'next';
import { pillars, services } from '@amc/shared';
import { siteOrigin } from '../lib/seo/metadata';

import {getInsightMap} from '../lib/server/insights';
import {articleUrls} from '../lib/seo/insights';

interface SitemapRoute {
  path: string;
  changeFrequency: 'weekly' | 'monthly';
  priority: number;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = siteOrigin();
  if (!origin || process.env.NEXT_PUBLIC_CONTENT_APPROVED !== 'true') return [];

  const routes: SitemapRoute[] = [
    { path: '', changeFrequency: 'weekly', priority: 1.0 },
    { path: '/services', changeFrequency: 'weekly', priority: 0.9 },
    { path: '/about', changeFrequency: 'monthly', priority: 0.7 },
    { path: '/contact', changeFrequency: 'monthly', priority: 0.7 },
    { path: '/booking', changeFrequency: 'monthly', priority: 0.8 },
    { path: '/faq', changeFrequency: 'monthly', priority: 0.7 },
    { path: '/privacy', changeFrequency: 'monthly', priority: 0.5 },
    { path: '/terms', changeFrequency: 'monthly', priority: 0.5 },
    ...pillars.map((p) => ({
      path: `/services/${p.id}`,
      changeFrequency: 'weekly' as const,
      priority: 0.9,
    })),
    ...services.map((s) => ({
      path: `/services/${s.slug}`,
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    })),
  ];

  const articles = await getInsightMap();
  const result: MetadataRoute.Sitemap = routes.flatMap(({ path, changeFrequency, priority }) =>
    (['en', 'ar'] as const).map((locale) => ({
      url: `${origin}/${locale}${path}`,
      changeFrequency,
      priority,
      alternates: {
        languages: {
          en: `${origin}/en${path}`,
          ar: `${origin}/ar${path}`,
          'x-default': `${origin}/en${path}`,
        },
      },
    }))
  );
  const languages: Record<string,string> = {};
  for(const {locale} of articles) languages[locale] = origin+'/'+locale+'/insights';
  for(const url of Object.values(languages)) result.push({url,changeFrequency:'weekly',priority:0.8,alternates:{languages}});
  for(const entry of articles){
    const {url,languages}=articleUrls(origin,entry);
    result.push({url,alternates:{languages},lastModified:new Date(entry.updatedAt)});
  }
  return result;
}
