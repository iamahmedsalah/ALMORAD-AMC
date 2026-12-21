import {headers} from 'next/headers';
import {cache} from 'react';
import {NextRequest} from 'next/server';
import {unstable_cache} from 'next/cache';
import type {Locale} from '@amc/shared';
import type {BlogArticle,BlogCard,BlogSiteEntry} from '@amc/shared/blog';
import {forward} from './api-proxy';

type Listing={items:BlogCard[];total:number};
type Detail={article:BlogArticle;related:BlogCard[];redirect:string|null};

export const homepageArticleLimit=6;

async function read<T>(endpoint:string,params:Record<string,string>={}):Promise<T|null>{
  if (!process.env.STAFF_API_ORIGIN&&process.env.NODE_ENV!=='development')return null;
  const url=new URL('/insights/'+endpoint,process.env.WEB_ORIGIN||'http://localhost:3000');
  url.search=new URLSearchParams(params).toString();
  const dynamic=endpoint==='article'||(endpoint==='list'&&params.limit!==String(homepageArticleLimit));
  const response=await forward(new NextRequest(url,dynamic?{headers:new Headers(await headers())}:{}),endpoint,'insights');
  if(response.status===404||response.status===400)return null;
  if(!response.ok) throw new Error('Insights unavailable ('+response.status+')');
  return response.json() as Promise<T>;
}

const options={revalidate:120,tags:['insights']};
const latest=unstable_cache((locale:Locale)=>read<Listing>('list',{locale,limit:String(homepageArticleLimit)}),['homepage-insights',String(homepageArticleLimit)],options);
export async function getInsights(locale:Locale,input:{page?:number;search?:string;pillar?:string;limit?:number}={}){
  try{
    if(input.limit===homepageArticleLimit&&!input.page&&!input.search&&!input.pillar)return await latest(locale);
    const {page=1,search='',pillar='',limit=9}=input;
    return await read<Listing>('list',{locale,page:String(page),search,pillar,limit:String(limit)});
  }catch{
    console.warn('Public article list unavailable');
    return null;
  }
}

export const getInsight=cache((locale:Locale,slug:string)=>read<Detail>('article',{locale,slug}));
export async function getInsightMap(){
  try{return await read<BlogSiteEntry[]>('sitemap')??[];}
  catch{console.warn('Public article sitemap unavailable');return [];}
}
