import type { MetadataRoute } from 'next';
import { siteOrigin } from '../lib/seo/metadata';

const PUBLIC_ASSET_ALLOW = [
  '/',
  '/favicon.ico',
  '/favicon-48.png',
  '/favicon-96.png',
  '/favicon.svg',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png',
  '/llms.txt',
];

export default function robots(): MetadataRoute.Robots {
  const origin = siteOrigin();
  const published = Boolean(origin) && process.env.NEXT_PUBLIC_CONTENT_APPROVED === 'true';
  return {
    rules: [
      {
        userAgent: '*',
        allow: published ? PUBLIC_ASSET_ALLOW : undefined,
        disallow: published ? ['/staff', '/*/staff', '/*/booking/manage', '/api', '/ops', '/health'] : '/',
      },
      ...(published
        ? [
            {
              userAgent: 'Googlebot-Image',
              allow: ['/', '/icon-192.png', '/icon-512.png', '/favicon-48.png', '/favicon-96.png', '/favicon.ico'],
            },
            {
              userAgent: 'Bingbot',
              allow: PUBLIC_ASSET_ALLOW,
              disallow: ['/staff', '/*/staff', '/*/booking/manage', '/api', '/ops', '/health'],
            },
          ]
        : []),
    ],
    sitemap: published ? `${origin}/sitemap.xml` : undefined,
  };
}
