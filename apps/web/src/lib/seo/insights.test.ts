import {afterEach,expect,it,vi} from 'vitest';
import type {BlogArticle} from '@amc/shared/blog';
import {articleJsonLd,articleMetadata,articleUrls,insightsMetadata} from './insights';
const origin='https://almorad-amc.com';
const article:BlogArticle={
  id:'test',title:'مقال تجريبي',locale:'ar',summary:'ملخص',slug:'مقال',alternateSlug:null,
  author:'فريق ALMORAD AMC',minutes:1,content:{type:'doc',content:[]},serviceSlugs:[],pillar:'marketing',
  coverId:'',coverAlt:'',featured:false,seoTitle:'',seoDescription:'',
  publishedAt:'2026-12-20T00:00:00.000Z',updatedAt:'2026-12-20T01:00:00.000Z'
};
afterEach(()=>vi.unstubAllEnvs());
it('exposes only published alternate URLs and the correct default',()=>{
  const {url,languages}=articleUrls(origin,article);
  expect(url).toBe(origin+'/ar/insights/'+encodeURIComponent(article.slug));
  expect(languages).toEqual({ar:url,'x-default':url});
  const paired=articleUrls(origin,{...article,alternateSlug:'example'});
  expect(paired.languages.en).toBe(origin+'/en/insights/example');
  expect(paired.languages['x-default']).toBe(paired.languages.en);
});
it('uses article markup and keeps search results out of the index',()=>{
  vi.stubEnv('NEXT_PUBLIC_SITE_URL',origin);
  vi.stubEnv('NEXT_PUBLIC_CONTENT_APPROVED','true');
  expect(articleJsonLd(article)[0]).toMatchObject({'@type':'BlogPosting',headline:article.title,dateModified:article.updatedAt});
  expect(articleMetadata(article).openGraph).toMatchObject({type:'article'});
  expect(insightsMetadata('ar',1,true).robots).toMatchObject({index:false});
});

it('distinguishes paginated article lists in both languages', () => {
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', origin);
  for (const locale of ['en', 'ar'] as const) {
    const first = insightsMetadata(locale, 1, false);
    const second = insightsMetadata(locale, 2, false);
    expect(first.description?.length).toBeGreaterThanOrEqual(150);
    expect(first.description?.length).toBeLessThanOrEqual(160);
    expect(second.title).not.toEqual(first.title);
    expect(second.description).not.toEqual(first.description);
    expect(second.alternates?.canonical).toBe(origin + '/' + locale + '/insights?page=2');
  }
});
