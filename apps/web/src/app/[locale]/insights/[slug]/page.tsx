import { notFound, permanentRedirect } from 'next/navigation';
import { services, articleOnlyServices } from '@amc/shared';
import { Container } from '@/components/layout/shell';
import { SolarIcon } from '@/components/ui/solar-icon';
import { ArticleBody, ArticleToc } from '@/features/insights/article-body';
import { ArticleMeta, Cover, StoryGrid } from '@/features/insights/cards';
import { ShareArticle } from '@/features/insights/share';
import styles from '@/features/insights/article.module.css';
import { Link } from '@/i18n/navigation';
import { publicLocale } from '@/lib/public-page';
import { articleJsonLd, articleMetadata, articlePath } from '@/lib/seo/insights';
import { serializeJsonLd } from '@/lib/seo/jsonld';
import { getInsight } from '@/lib/server/insights';

type Props = { params: Promise<{ locale: string; slug: string }> };

async function loadArticle(params: Props['params']) {
  const locale = await publicLocale(params);
  let slug: string;
  try {
    slug = decodeURIComponent((await params).slug);
  } catch {
    notFound();
  }
  const result = await getInsight(locale, slug);
  if (!result) notFound();
  if (result.redirect) permanentRedirect(`/${locale}${articlePath(result.redirect)}`);
  return result;
}

export async function generateMetadata({ params }: Props) {
  const { article } = await loadArticle(params);
  return articleMetadata(article);
}

export default async function Article({ params }: Props) {
  const { article, related } = await loadArticle(params);
  const { locale, content, title, author, summary } = article;
  const ar = locale === 'ar';
  const topics=articleOnlyServices.filter(service=>article.serviceSlugs.includes(service.slug));
  const relevant = services.filter(service => article.serviceSlugs.includes(service.slug));
  return (
    <Container className={styles.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(articleJsonLd(article)) }} />
      <article>
        <header className={styles.intro}>
          <Link href="/insights" className={styles.back}>
            <SolarIcon name="alt-arrow-left-linear" className="directional-icon" />
            {ar ? 'كل المقالات' : 'All articles'}
          </Link>
          <ArticleMeta post={article} />
          <h1><bdi>{title}</bdi></h1>
          <p><bdi>{summary}</bdi></p>
          <div className={styles.byline}>
            <span>{ar ? 'بقلم' : 'By'} <bdi>{author}</bdi></span>
            <ShareArticle locale={locale} title={title} />
          </div>
          <Cover post={article} eager />
        </header>
        <div className={styles.reading}>
          <ArticleToc content={content} locale={locale} />
          <ArticleBody content={content} />
        </div>
        <footer className={styles.next}>
          {(relevant.length > 0 || topics.length > 0) && (
            <nav aria-labelledby="insight-services">
              <h2 id="insight-services">{ar ? 'خدمات ذات صلة' : 'Related services'}</h2>
              {topics.map(s=><span key={s.slug}>{s[locale]}</span>)}
              {relevant.map(s => (
                <Link key={s.slug} href={`/services/${s.slug}`}>
                  {s[locale]}<SolarIcon name="arrow-right-linear" className="directional-icon" />
                </Link>
              ))}
            </nav>
          )}
          <Link href={relevant.length === 1 && !topics.length ? `/booking?service=${relevant[0]!.slug}` : '/booking'} className="button button-primary">
            {ar ? 'احجز استشارة' : 'Book a consultation'}
            <SolarIcon name="arrow-right-linear" className="directional-icon" />
          </Link>
        </footer>
      </article>
      {related.length > 0 && (
        <section className={styles.related} aria-labelledby="insight-related">
          <h2 id="insight-related">{ar ? 'مقالات ذات صلة' : 'Related articles'}</h2>
          <StoryGrid items={related.slice(0, 3)} related />
        </section>
      )}
    </Container>
  );
}
