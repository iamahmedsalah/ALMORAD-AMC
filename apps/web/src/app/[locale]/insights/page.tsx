import { cache } from 'react';
import { notFound } from 'next/navigation';
import { articleCategories, type Locale } from '@amc/shared';
import { Container } from '@/components/layout/shell';
import { SolarIcon } from '@/components/ui/solar-icon';
import { StoryGrid } from '@/features/insights/cards';
import styles from '@/features/insights/insights.module.css';
import { Link } from '@/i18n/navigation';
import { publicLocale } from '@/lib/public-page';
import { insightsMetadata } from '@/lib/seo/insights';
import { getInsights } from '@/lib/server/insights';

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const searchLimit = 120;
const pageSize = 9;
const list = cache((locale: Locale, page: number, search: string, pillar?: string) =>
  getInsights(locale, { page, search, pillar, limit: pageSize })
);

async function filters(searchParams: Props['searchParams']) {
  const query = await searchParams;
  const pillar = articleCategories.find(p => p.id === query.pillar)?.id;
  const search = typeof query.search === 'string' ? query.search.trim().slice(0, searchLimit) : '';
  const page = typeof query.page === 'string' && /^(?:[1-9]\d{0,4}|100000)$/.test(query.page) ? Number(query.page) : 1;
  return { pillar, search, page, filtered: Boolean(search || pillar) };
}

export async function generateMetadata({ params, searchParams }: Props) {
  const locale = await publicLocale(params);
  const { page, filtered, search, pillar } = await filters(searchParams);
  const result = await list(locale, page, search, pillar);
  const metadata = insightsMetadata(locale, page, filtered);
  return result?.items.length ? metadata : { ...metadata, robots: { index: false, follow: true } };
}

export default async function Insights({ params, searchParams }: Props) {
  const locale = await publicLocale(params);
  const ar = locale === 'ar';
  const { page, search, pillar, filtered } = await filters(searchParams);
  const result = await list(locale, page, search, pillar);
  const pages = result ? Math.ceil(result.total / pageSize) : 0;
  const numbers = new Intl.NumberFormat(ar ? 'ar-EG' : 'en-GB');
  if (result && page > 1 && page > pages) notFound();

  function pageLink(number: number) {
    const query = new URLSearchParams();
    if (search) query.set('search', search);
    if (pillar) query.set('pillar', pillar);
    if (number > 1) query.set('page', String(number));
    return query.size ? `/insights?${query}` : '/insights';
  }

  return (
    <Container className={styles.index}>
      <header className={styles.intro}>
        <h1>{ar ? 'مدونة المراد' : 'Insights'}</h1>
        <p>{ar ? 'مقالات من فريق المراد عن التسويق والإعلان والاستشارات وتطوير المواقع.' : 'Articles from the ALMORAD AMC team on marketing, advertising, consulting and web development.'}</p>
      </header>
      <form className={styles.filters} action={`/${locale}/insights`} method="get" role="search" key={`${search}:${pillar}`}>
        <label>
          {ar ? 'ابحث في المقالات' : 'Search articles'}
          <input type="search" name="search" dir="auto" maxLength={searchLimit} defaultValue={search}
            placeholder={ar ? 'كلمة في العنوان أو الملخص' : 'Title or summary'} />
        </label>
        <label>
          {ar ? 'التخصص' : 'Topic'}
          <select name="pillar" defaultValue={pillar || ''}>
            <option value="">{ar ? 'كل التخصصات' : 'All topics'}</option>
            {articleCategories.map(p => <option key={p.id} value={p.id}>{p[locale]}</option>)}
          </select>
        </label>
        <button className="button button-primary" type="submit">{ar ? 'بحث' : 'Search'}</button>
        {filtered && <Link href="/insights">{ar ? 'مسح الفلاتر' : 'Clear filters'}</Link>}
      </form>
      {!result ? (
        <div className={styles.empty} role="status">
          <p>{ar ? 'تعذّر تحميل المقالات الآن.' : 'Articles are temporarily unavailable.'}</p>
          <a href={`/${locale}${pageLink(page)}`}>{ar ? 'حاول مرة أخرى' : 'Try again'}</a>
        </div>
      ) : result.items.length === 0 ? (
        <div className={styles.empty} role="status">
          {filtered ? (
            <p>{ar ? 'لم نجد مقالات مطابقة. جرّب كلمة أخرى أو اختر كل التخصصات.' : 'No matching articles. Try a different search or select all topics.'}</p>
          ) : (
            <>
              <p>{ar ? 'لا توجد مقالات منشورة بالعربية حاليًا.' : 'There are no published articles in English yet.'}</p>
              <Link href="/services">{ar ? 'استكشف خدماتنا' : 'Explore our services'}</Link>
            </>
          )}
        </div>
      ) : (
        <StoryGrid items={result.items} firstPage={page === 1} />
      )}
      {pages > 1 && (
        <nav className={styles.pager} aria-label={ar ? 'صفحات المقالات' : 'Article pages'}>
          {page > 1 && (
            <Link href={pageLink(page - 1)} rel="prev">
              <SolarIcon name="alt-arrow-left-linear" className="directional-icon" />
              {ar ? 'السابق' : 'Previous'}
            </Link>
          )}
          <span aria-current="page">{ar
            ? `صفحة ${numbers.format(page)} من ${numbers.format(pages)}`
            : `Page ${numbers.format(page)} of ${numbers.format(pages)}`}</span>
          {page < pages && (
            <Link href={pageLink(page + 1)} rel="next">
              {ar ? 'التالي' : 'Next'}
              <SolarIcon name="alt-arrow-right-linear" className="directional-icon" />
            </Link>
          )}
        </nav>
      )}
    </Container>
  );
}
