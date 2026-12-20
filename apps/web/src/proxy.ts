import createMiddleware from 'next-intl/middleware';
import {NextRequest, NextResponse} from 'next/server';
import {routing} from './i18n/routing';
import {forward} from './lib/server/api-proxy';

const localize = createMiddleware(routing);
export default async function proxy(request: NextRequest) {
  const url = request.nextUrl;
  const match = /^\/(ar|en)\/insights\/([^/]+)\/?$/.exec(url.pathname);
  if (!match) return localize(request);
  const locale = match[1]!;
  const other = locale === 'en' ? 'ar' : 'en';
  const switching = url.searchParams.get('from') === other;
  let slug: string;
  try { slug = decodeURIComponent(match[2]!); } catch { return localize(request); }

  const lookup = new URL('/insights/resolve', url.origin);
  lookup.search = new URLSearchParams({locale:switching ? other : locale, slug}).toString();
  const response = await forward(new NextRequest(lookup,{headers:request.headers}), 'resolve', 'insights');
  const result: {slug:string;alternateSlug:string|null}|null = response.ok ? await response.json() : null;
  if (switching || (result && result.slug !== slug)) {
    const target = switching ? result?.alternateSlug : result?.slug;
    const destination = url.clone();
    destination.pathname = '/' + locale + '/insights' + (target ? '/' + encodeURIComponent(target) : '');
    destination.searchParams.delete('from');
    return NextResponse.redirect(destination, switching ? 307 : 301);
  }
  const page = localize(request);
  // next-intl assumes identical slugs. Article metadata owns the translated links.
  page.headers.delete('link');
  return page;
}
export const config = {matcher: ['/', '/(ar|en)/:path*']};
