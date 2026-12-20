import type {Metadata} from 'next';
import type {Locale} from '@amc/shared';
import type {BlogArticle,BlogSiteEntry} from '@amc/shared/blog';
import {pageMetadata,siteOrigin} from './metadata';
import {breadcrumbJsonLd} from './jsonld';

export function insightsMetadata(locale:Locale,page:number,filtered:boolean):Metadata {
  const ar=locale==='ar';
  const title=(ar?'مدونة المراد':'Insights')+(page>1?' · '+page:'');
  const meta=pageMetadata(locale,'/insights'+(page>1?'?page='+page:''),title,ar?
    'مقالات فريق المراد عن التسويق والإعلان والاستشارات وتطوير المواقع.':
    'Read the ALMORAD AMC team’s articles on marketing, advertising, consulting and web development.');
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
