import {BadRequestException, ForbiddenException} from '@nestjs/common';
import {z} from 'zod';
import {can, localeSchema, articleCategories, articleServices, type StaffRole} from '@amc/shared';
import {blogActions, blogStatuses, type BlogDraft, type BlogNode} from '@amc/shared/blog';

export type Actor = {id:string;role:StaffRole};
export function scope(actor:Actor) {
  if (!can(actor.role,'blog:write')) throw new ForbiddenException();
  return can(actor.role,'blog:review') ? {} : {post:{authorId:actor.id}};
}

export function parse<T>(schema:z.ZodType<T>,value:unknown):T {
  const result=schema.safeParse(value);
  if (!result.success) throw new BadRequestException('Invalid article data');
  return result.data;
}
export const idQuery=z.strictObject({id:z.uuid()});
export const createInput=z.strictObject({locale:localeSchema, postId:z.uuid().optional(), idempotencyKey:z.uuid()});
const command=idQuery.extend({version:z.int().positive()});
export const actionInput=command.extend({action:z.enum(blogActions),reason:z.string().trim().max(500).optional()});
const search=z.string().trim().max(120).default('');
const page=z.coerce.number().int().min(1).max(100000).default(1);
const pillar=z.string().refine(p=>!p||articleCategories.some(v=>v.id===p));
export const listQuery=z.strictObject({
  page,search,locale:localeSchema.optional(),status:z.enum(blogStatuses).optional(),mine:z.enum(['true','false']).optional()
});
export const publicQuery=z.strictObject({locale:localeSchema,page,search,pillar:pillar.optional(),limit:z.coerce.number().int().min(1).max(9).default(9)});
const slug=z.string().trim().normalize().toLowerCase().max(120).regex(/^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u);
export const articleQuery=z.strictObject({slug,locale:localeSchema});

const link=z.string().max(2048).refine(value=>{
  if(/[\s\\\u0000-\u001f]/u.test(value))return false;
  if(/^\/(?!\/)/.test(value))return true;
  try{
    const url=new URL(value);
    return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password;
  }catch{return false;}
});

const mark=z.discriminatedUnion('type',[
  z.object({type:z.enum(['bold','italic','strike','underline'])}),
  z.object({type:z.literal('link'),attrs:z.object({href:link})})
]);
const inline=z.discriminatedUnion('type',[
  z.object({type:z.literal('text'),text:z.string().min(1),marks:z.array(mark).max(5).optional()}),
  z.object({type:z.literal('hardBreak')})
]);
const lines=z.array(inline).max(2000).optional();
const paragraph=z.object({type:z.literal('paragraph'),content:lines});
const image=z.object({type:z.literal('image'),attrs:z.object({
  src:z.string().startsWith('/media/insights/').refine(value=>z.uuid().safeParse(value.slice('/media/insights/'.length)).success),
  alt:z.string().trim().max(200)
})});
const blocks=z.discriminatedUnion('type',[
  paragraph,image,
  z.object({type:z.literal('heading'),attrs:z.object({level:z.union([z.literal(2),z.literal(3)])}),content:lines}),
  z.object({type:z.literal('horizontalRule')}),
  z.object({type:z.literal('blockquote'),content:z.array(z.unknown()).min(1)}),
  z.object({type:z.enum(['bulletList','orderedList']),attrs:z.object({start:z.int().positive().max(99999).optional()}).optional(),content:z.array(z.object({type:z.literal('listItem'),content:z.array(z.unknown()).min(1)})).min(1)})
]);

// Bound nesting before walking untrusted editor JSON. Unknown attributes never enter the saved document.
function block(raw:unknown, depth=0):BlogNode {
  if (depth>8) throw new BadRequestException('Article nesting limit');
  const node=parse(blocks,raw);
  if(node.type==='blockquote')return {...node,content:node.content.map(n=>block(n,depth+1))};
  if(node.type==='bulletList'||node.type==='orderedList'){
    return {...node,content:node.content.map(item=>{
      const content=item.content.map(n=>block(n,depth+1));
      if(content[0]?.type!=='paragraph')throw new BadRequestException('Invalid list item');
      return {type:'listItem',content};
    })};
  }
  return node as BlogNode;
}

export const saveInput=command.extend({draft:z.strictObject({
  title:z.string().max(180),slug:slug.or(z.literal('')),summary:z.string().max(500),pillar,
  coverId:z.uuid().or(z.literal('')),coverAlt:z.string().max(200),byline:z.string().trim().max(100),
  seoTitle:z.string().max(100),seoDescription:z.string().max(300),
  serviceSlugs:z.array(z.string().refine(s=>articleServices.some(item=>item.slug===s))).max(articleServices.length),
  content:z.strictObject({type:z.literal('doc'),content:z.array(z.unknown()).max(2000).transform(values=>values.map(value=>block(value)))})
})});
export function emptyDraft():BlogDraft {
  return {title:'',slug:'',summary:'',pillar:'',coverId:'',coverAlt:'',byline:'',seoTitle:'',seoDescription:'',serviceSlugs:[],
    content:{type:'doc',content:[{type:'paragraph'}]}};
}

export function inspectArticle(draft:BlogDraft, complete=false) {
  let words=0;
  let inlineImage:{id:string;alt:string}|undefined;
  const mediaIds=new Set<string>();
  if(draft.coverId) mediaIds.add(draft.coverId);
  function inspect(node:BlogNode) {
    if(node.type==='image'){
      if(complete&&!node.attrs?.alt)throw new BadRequestException('Missing image description');
      const id=String(node.attrs?.src).slice('/media/insights/'.length);
      mediaIds.add(id);
      if(!draft.coverId&&!inlineImage&&typeof node.attrs?.alt==='string'&&node.attrs.alt.trim()){
        inlineImage={id,alt:node.attrs.alt};
      }
    }
    if(node.text) words+=node.text.match(/\S+/gu)?.length??0;
    node.content?.forEach(inspect);
  }
  inspect(draft.content);
  if(complete&&(!words||!draft.slug||!draft.title.trim()||!draft.pillar||!draft.summary.trim()||
      (draft.coverId&&!draft.coverAlt.trim())))throw new BadRequestException('Incomplete article');
  return {minutes:Math.max(1,Math.ceil(words/200)),mediaIds:[...mediaIds],inlineImage};
}
