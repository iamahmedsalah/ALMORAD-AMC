import type {Metadata} from 'next';
import type {Locale} from '@amc/shared';
import type {BlogArticle,BlogSiteEntry} from '@amc/shared/blog';
import {pageMetadata,siteOrigin} from './metadata';
import {breadcrumbJsonLd} from './jsonld';

export function insightsMetadata(locale:Locale,page:number,filtered:boolean):Metadata {
  const ar = locale === 'ar';
  const title = ar ? 'مدونة المراد عن التسويق والإعلان والأعمال' : 'Marketing, Advertising & Business Insights';
  const introduction = ar
    ? page > 1 ? `تصفح الصفحة ${page} من مقالات فريق المراد` : 'اقرأ مقالات فريق المراد AMC'
    : page > 1 ? `Explore page ${page} of articles` : 'Explore articles';
  const description = ar
    ? `${introduction} عن التسويق والإعلان واستشارات الأعمال وتطوير المواقع، وتابع أحدث ما يكتبه الفريق لأصحاب الشركات والمتاجر الإلكترونية في مصر.`
    : `${introduction} by the ALMORAD AMC team on marketing, advertising, business consulting and web development for businesses and online stores in Egypt.`;
  const pageLabel = ar ? 'الصفحة ' + page : 'Page ' + page;
  const meta = pageMetadata(
    locale,
    page > 1 ? '/insights?page=' + page : '/insights',
    page > 1 ? title + ' · ' + pageLabel : title,
    description
  );
  if(filtered)meta.robots={index:false,follow:true};
  if(page>1&&meta.alternates)delete meta.alternates.languages;
  return meta;
}

export const articlePath=(slug:string)=>'/insights/'+encodeURIComponent(slug);
export function articleUrls(origin:string,entry:Pick<BlogSiteEntry,'locale'|'slug'|'alternateSlug'>){
  const {locale,slug,alternateSlug}=entry;
  const other=locale==='ar'?'en':'ar';
  const url=origin+'/'+locale+articlePath(slug);
  const languages:Record<string,string>={[locale]:url};
  if(alternateSlug)languages[other]=origin+'/'+other+articlePath(alternateSlug);
  languages['x-default']=languages.en??url;
  return {url,languages};
}

export function articleMetadata(article:BlogArticle):Metadata {
  const {locale,slug,coverId,seoTitle,title,seoDescription,summary}=article;
  const meta=pageMetadata(locale,articlePath(slug),seoTitle||title,seoDescription||summary,
    coverId?{image:'/media/insights/'+coverId}:undefined);
  const origin=siteOrigin();
  if(origin){
    const {url,languages}=articleUrls(origin,article);
    meta.alternates={canonical:url,languages};
  }
  meta.openGraph={...meta.openGraph,type:'article',publishedTime:article.publishedAt,modifiedTime:article.updatedAt,
    alternateLocale:article.alternateSlug?[locale==='ar'?'en_US':'ar_EG']:[]};
  return meta;
}

export function articleJsonLd(article:BlogArticle){
  const origin=siteOrigin();
  if(!origin)return [];
  const {locale,coverId,author,title,summary,publishedAt,updatedAt}=article;
  const {url}=articleUrls(origin,article);
  const team=author==='فريق ALMORAD AMC'||author==='ALMORAD AMC Team';
  return [{
    '@context':'https://schema.org','@type':'BlogPosting',mainEntityOfPage:url,url,
    headline:title,description:summary,inLanguage:locale,datePublished:publishedAt,dateModified:updatedAt,
    ...(coverId?{image:origin+'/media/insights/'+coverId}:{}),
    author:{'@type':team?'Organization':'Person',name:author},
    publisher:{'@type':'Organization','@id':origin+'/#organization',name:'ALMORAD AMC'}
  },breadcrumbJsonLd([
    {name:'ALMORAD AMC',item:origin+'/'+locale},
    {name:locale==='ar'?'مدونة المراد':'Insights',item:origin+'/'+locale+'/insights'},
    {name:title,item:url}
  ])];
}
