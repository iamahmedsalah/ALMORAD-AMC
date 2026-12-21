import {Inject, Injectable, NotFoundException} from '@nestjs/common';
import type {Locale} from '@amc/shared';
import type {BlogArticle,BlogCard,BlogDraft,BlogSiteEntry} from '@amc/shared/blog';
import type {Prisma} from '../../generated/prisma/client.js';
import {PrismaService} from '../../prisma/prisma.service.js';
import {articleQuery,inspectArticle,parse,publicQuery} from './validation.js';

// Only project the published revision. A draft can coexist with a different live version.
const select={
  id:true,postId:true,locale:true,featured:true,publishedAt:true,
  live:{select:{data:true,createdAt:true}}
} as const;
type Item=Prisma.BlogTranslationGetPayload<{select:typeof select}>;
const data=(item:Item)=>item.live!.data as unknown as BlogDraft;
function card(item:Item):BlogCard {
  const draft=data(item);
  const {title,slug,summary,pillar,coverId,coverAlt}=draft;
  const {minutes,inlineImage}=inspectArticle(draft);
  return {
    title,slug,summary,pillar,coverId,coverAlt,id:item.id,locale:item.locale as Locale,featured:item.featured,
    publishedAt:item.publishedAt!.toISOString(),updatedAt:item.live!.createdAt.toISOString(),
    author:draft.byline||(item.locale==='ar'?'فريق ALMORAD AMC':'ALMORAD AMC Team'),
    minutes,inlineImage
  };
}
function published(locale:string,pillar?:string,search?:string):Prisma.BlogTranslationWhereInput {
  return {locale,liveId:{not:null},live:{
    ...(pillar?{data:{path:['pillar'],equals:pillar}}:{}),
    ...(search?{OR:['title','summary'].map(field=>({data:{path:[field],string_contains:search,mode:'insensitive' as const}}))}:{})
  }};
}

@Injectable()
export class PublicBlogService {
  constructor(@Inject(PrismaService) private readonly db:PrismaService){}

  async list(input:unknown){
    const {locale,pillar,search,page,limit}=parse(publicQuery,input);
    const where=published(locale,pillar,search);
    const [items,total]=await this.db.$transaction([
      this.db.blogTranslation.findMany({where,select,orderBy:[{featured:'desc'},{publishedAt:'desc'},{id:'desc'}],take:limit,skip:(page-1)*limit}),
      this.db.blogTranslation.count({where})
    ]);
    return {items:items.map(card),total};
  }

  // Route aliases and language switches without transferring article bodies in the proxy.
  async resolve(input:unknown){
    const {locale,slug}=parse(articleQuery,input);
    const [entry]=await this.db.$queryRaw<{slug:string;alternateSlug:string|null}[]>`
      SELECT r."data"->>'slug' AS slug, o."data"->>'slug' AS "alternateSlug"
      FROM "BlogSlug" s JOIN "BlogTranslation" t ON s."translationId"=t.id
      JOIN "BlogRevision" r ON r.id=t."liveId"
      LEFT JOIN "BlogTranslation" a ON a."postId"=t."postId" AND a.id<>t.id
      LEFT JOIN "BlogRevision" o ON o.id=a."liveId"
      WHERE s.locale=${locale} AND s.slug=${slug}`;
    if(!entry)throw new NotFoundException();
    return entry;
  }

  async article(input:unknown){
    const {locale,slug}=parse(articleQuery,input);
    const item=await this.db.blogTranslation.findFirst({where:{...published(locale),slugs:{some:{locale,slug}}},select});
    if(!item)throw new NotFoundException();
    const {content,seoTitle,seoDescription,serviceSlugs,pillar}=data(item);
    const [other,related]=await this.db.$transaction([
      this.db.blogTranslation.findFirst({where:{postId:item.postId,locale:{not:locale},liveId:{not:null}},select}),
      this.db.blogTranslation.findMany({where:{...published(locale,pillar),id:{not:item.id}},select,take:3,orderBy:[{publishedAt:'desc'},{id:'desc'}]})
    ]);
    const article:BlogArticle={...card(item),content,seoTitle,seoDescription,serviceSlugs,alternateSlug:other?data(other).slug:null};
    return {article,related:related.map(card),redirect:article.slug===slug?null:article.slug};
  }

  async sitemap():Promise<BlogSiteEntry[]>{
    // The sitemap needs only current, public slugs and revision dates, never article bodies.
    return this.db.$queryRaw<BlogSiteEntry[]>`
      SELECT t."locale", r."data"->>'slug' AS slug, o."data"->>'slug' AS "alternateSlug", r."createdAt" AS "updatedAt"
      FROM "BlogTranslation" t JOIN "BlogRevision" r ON r.id=t."liveId"
      LEFT JOIN "BlogTranslation" a ON a."postId"=t."postId" AND a.id<>t.id
      LEFT JOIN "BlogRevision" o ON o.id=a."liveId"
      ORDER BY t.id LIMIT 49000`;
  }
}
