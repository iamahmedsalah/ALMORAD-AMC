import Image from 'next/image';
import { articleCategories, type Locale } from '@amc/shared';
import type { BlogCard } from '@amc/shared/blog';
import { Link } from '@/i18n/navigation';
import { SolarIcon } from '@/components/ui/solar-icon';
import { articlePath } from '../../lib/seo/insights';
import { ArticleSlider } from './article-slider';
import styles from './insights.module.css';

export function ArticleMeta({ post }: { post: BlogCard }) {
  const ar = post.locale === 'ar';
  const language = ar ? 'ar-EG' : 'en-GB';
  const pillar = articleCategories.find(p => p.id === post.pillar);
  const date = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeZone: 'Africa/Cairo' });
  const minutes = new Intl.NumberFormat(language, { style: 'unit', unit: 'minute', unitDisplay: 'long' });
  return (
    <div className={styles.meta}>
      {pillar && <strong>{pillar[post.locale]}</strong>}
      <time dateTime={post.publishedAt}>{date.format(new Date(post.publishedAt))}</time>
      <span><SolarIcon name="clock-circle-linear" />{minutes.format(post.minutes)}</span>
    </div>
  );
}

export function Cover({ post, eager = false }: { post: BlogCard; eager?: boolean }) {
  if (!post.coverId) return null;
  return (
    <Image src={`/media/insights/${post.coverId}`} alt={post.coverAlt} width={1280} height={720}
      className={styles.cover} unoptimized loading={eager ? 'eager' : 'lazy'} />
  );
}

function Story({ post, heading: Heading, lead = false, eager = false, slide = false }: {
  post: BlogCard; heading: 'h2' | 'h3'; lead?: boolean; eager?: boolean; slide?: boolean;
}) {
  const image = slide && !post.coverId && post.inlineImage
    ? {...post, coverId:post.inlineImage.id, coverAlt:post.inlineImage.alt} : post;
  return (
    <article className={styles.story} data-lead={lead || undefined}>
      <Link href={articlePath(post.slug)} aria-labelledby={`story-${post.id}`}>
        <Cover post={image} eager={eager} />
        <div className={styles.storyText}>
          <ArticleMeta post={post} />
          <Heading id={`story-${post.id}`}><bdi>{post.title}</bdi></Heading>
          <p><bdi>{post.summary}</bdi></p>
          {(lead || slide) && (
            <span className={styles.read}>
              {post.locale === 'ar' ? 'اقرأ المقال' : 'Read article'}
              <SolarIcon name="arrow-right-linear" className="directional-icon" />
            </span>
          )}
        </div>
      </Link>
    </article>
  );
}

export function LatestInsights({ locale, items }: { locale: Locale; items: BlogCard[] | null }) {
  return (
    <section id="latest-insights" className={styles.latest} aria-labelledby="latest-insights-title">
      <div className={styles.heading}>
        <h2 id="latest-insights-title">{locale === 'ar' ? 'مدونة المراد' : 'Blog'}</h2>
        <Link href="/insights">
          {locale === 'ar' ? 'كل المقالات' : 'All articles'}
          <SolarIcon name="arrow-right-linear" className="directional-icon" />
        </Link>
      </div>
      {items?.length ? <ArticleSlider locale={locale} count={items.length}>
        {items.map(post => <Story key={post.id} post={post} heading="h3" slide />)}
      </ArticleSlider> : <p role="status">{items
        ? (locale==='ar'?'لا توجد مقالات منشورة حاليًا.':'No articles have been published yet.')
        : (locale==='ar'?'تعذّر تحميل المقالات الآن.':'Articles are temporarily unavailable.')}</p>}
    </section>
  );
}

export function StoryGrid({ items, firstPage = false, related = false }: {
  items: BlogCard[]; firstPage?: boolean; related?: boolean;
}) {
  return (
    <div className={styles.grid}>
      {items.map((post, index) => (
        <Story key={post.id} post={post} heading={related ? 'h3' : 'h2'}
          eager={!related && index === 0} lead={firstPage && index === 0} />
      ))}
    </div>
  );
}
