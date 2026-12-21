import {selectionPage,selectionSize,selectionWindow} from '../bulk-removal.js';
import {BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException} from '@nestjs/common';
import {can, type Locale} from '@amc/shared';
import {blogStatuses, type BlogDetail, type BlogDraft, type BlogList, type BlogRow} from '@amc/shared/blog';
import type {Prisma} from '../../generated/prisma/client.js';
import {PrismaService} from '../../prisma/prisma.service.js';
import {actionInput,createInput,emptyDraft,idQuery,inspectArticle,listQuery,parse,saveInput,scope,type Actor} from './validation.js';

const names={firstName:true,lastName:true} as const;
const include={post:{select:{author:{select:names},translations:{select:{id:true}}}}} as const;
type Row=Prisma.BlogTranslationGetPayload<{include:typeof include}>;
type Tx=Prisma.TransactionClient;
const name=(user:{firstName:string;lastName:string}|null)=>user?[user.firstName,user.lastName].join(' ').trim():'';
const toJson=(data:BlogDraft)=>data as unknown as Prisma.InputJsonObject;

function row(item:Row):BlogRow {
  const draft=item.draft as unknown as BlogDraft;
  return {
    id:item.id,postId:item.postId,locale:item.locale as Locale,title:draft.title,slug:draft.slug,
    coverId:draft.coverId,authorName:name(item.post.author),status:item.status,version:item.version,
    featured:item.featured,live:!!item.liveId,updatedAt:item.updatedAt.toISOString(),
    otherId:item.post.translations.find(t=>t.id!==item.id)?.id??null
  };
}
const conflict=()=>new ConflictException({code:'VERSION_CONFLICT'});
const slugTaken=()=>new ConflictException({code:'SLUG_TAKEN'});

async function detail(tx:Tx,actor:Actor,id:string):Promise<BlogDetail>{
  const article=await tx.blogTranslation.findFirst({where:{id,...scope(actor)},include});
  if(!article)throw new NotFoundException();
  const events=can(actor.role,'blog:review')?await tx.staffAuditEvent.findMany({
    where:{subjectId:id,action:{startsWith:'BLOG_'}},orderBy:{createdAt:'desc'},take:100,
    select:{actor:{select:names},createdAt:true,action:true}
  }):[];
  return {...row(article),draft:article.draft as unknown as BlogDraft,note:article.note,
    history:events.map(e=>({action:e.action.slice(5),actor:name(e.actor),createdAt:e.createdAt.toISOString()}))};
}
async function audit(tx:Tx,actor:Actor,id:string,action:string,reason?:string) {
  await tx.staffAuditEvent.create({data:{actorId:actor.id,subjectId:id,action:'BLOG_'+action,...(reason?{details:{reason}}:{})}});
}

@Injectable()
export class StaffBlogService {
  constructor(@Inject(PrismaService) private readonly db:PrismaService){}

  private listFilters(actor:Actor,input:unknown){
    const {page,search,locale,status,mine}=parse(listQuery,input);
    const match={contains:search,mode:'insensitive' as const};
    const filter:Prisma.BlogTranslationWhereInput={
      ...scope(actor),...(mine==='true'?{post:{authorId:actor.id}}:{}),locale,
      ...(search?{OR:[
        {draft:{path:['title'],string_contains:search,mode:'insensitive'}},
        {post:{author:{firstName:match}}},{post:{author:{lastName:match}}}
      ]}:{})
    };
    const where={...filter,status:status??{not:'ARCHIVED' as const}};
    return {where,filter,page};
  }

  async selection(actor:Actor,input:unknown){
    if(!can(actor.role,'blog:delete'))throw new ForbiddenException();
    const window=selectionWindow(input);
    const {where}=this.listFilters(actor,window.filters);
    const rows=await this.db.blogTranslation.findMany({
      where:{...window.where,AND:[where,{status:{not:'ARCHIVED'}}]},
      select:{id:true,version:true,liveId:true},orderBy:{id:'asc'},take:selectionSize
    });
    return selectionPage(rows.map(({id,version,liveId})=>({id,version,affected:!!liveId})),window.asOf);
  }

  async list(actor:Actor,input:unknown):Promise<BlogList>{
    const {where,filter,page}=this.listFilters(actor,input);
    const [items,total,groups]=await this.db.$transaction([
      this.db.blogTranslation.findMany({where,include,skip:(page-1)*20,take:20,orderBy:[{updatedAt:'desc'},{id:'desc'}]}),
      this.db.blogTranslation.count({where}),
      this.db.blogTranslation.groupBy({by:['status'],where:filter,_count:true})
    ]);
    const counts=Object.fromEntries(blogStatuses.map(s=>[s,0])) as BlogList['counts'];
    for(const g of groups) counts[g.status]=g._count;
    return {items:items.map(row),total,counts};
  }

  detail(actor:Actor,input:unknown){return detail(this.db,actor,parse(idQuery,input).id);}

  async create(actor:Actor,input:unknown){
    const {postId,locale,idempotencyKey}=parse(createInput,input);
    return this.db.$transaction(async tx=>{
      await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${idempotencyKey}))`;
      const existing=await tx.blogTranslation.findUnique({where:{idempotencyKey}});
      if(existing){
        if(existing.creatorId!==actor.id||existing.locale!==locale||(postId&&existing.postId!==postId))throw conflict();
        return detail(tx,actor,existing.id);
      }
      if(postId){
        const original=await tx.blogTranslation.findFirst({where:{postId,...scope(actor)}});
        if(!original)throw new NotFoundException();
      }
      const article=await tx.blogTranslation.create({data:{
        post:postId?{connect:{id:postId}}:{create:{authorId:actor.id}},
        locale,creatorId:actor.id,idempotencyKey,draft:toJson(emptyDraft())
      }});
      await audit(tx,actor,article.id,'CREATE');
      return detail(tx,actor,article.id);
    }).catch(error=>{if(error.code==='P2002')throw conflict();throw error;});
  }

  async change(actor:Actor,input:unknown,save:boolean){
    const command=save?parse(saveInput,input):parse(actionInput,input);
    const {id,version}=command;
    const action='draft' in command?'SAVE':command.action;
    const reason='reason' in command?command.reason||undefined:undefined;
    if(['REQUEST_CHANGES','APPROVE'].includes(action)&&!can(actor.role,'blog:review'))throw new ForbiddenException();
    if(['ARCHIVE','RESTORE'].includes(action)&&!can(actor.role,'blog:delete'))throw new ForbiddenException();
    if(['PUBLISH','UNPUBLISH','PIN','UNPIN'].includes(action)&&!can(actor.role,'blog:publish'))throw new ForbiddenException();
    if((action==='REQUEST_CHANGES'&&!reason)||(reason&&reason.length<3))throw new BadRequestException();
    return this.db.$transaction(async tx=>{
      const current=await tx.blogTranslation.findFirst({where:{id,...scope(actor)}});
      if(!current)throw new NotFoundException();
      if(current.version!==version||((current.status==='ARCHIVED')!==(action==='RESTORE')))throw conflict();
      const before=current.draft as unknown as BlogDraft;
      const draft='draft' in command?command.draft:before;
      if(draft.byline!==before.byline&&actor.role!=='ADMIN')throw new ForbiddenException();
      const {mediaIds}=inspectArticle(draft,['SUBMIT','APPROVE','PUBLISH'].includes(action));
      const patch:Prisma.BlogTranslationUncheckedUpdateInput={version:{increment:1}};
      if(action==='SAVE'||action==='PUBLISH'){
        if(mediaIds.length&&await tx.blogMedia.count({where:{translationId:id,id:{in:mediaIds}}})!==mediaIds.length)
          throw new BadRequestException('Invalid article images');
        if(draft.slug){
          const taken=await tx.blogSlug.findUnique({where:{locale_slug:{locale:current.locale,slug:draft.slug}}});
          if(taken&&taken.translationId!==id)throw slugTaken();
          if(action==='PUBLISH'&&!taken)
            await tx.blogSlug.create({data:{locale:current.locale,slug:draft.slug,translationId:id}});
        }
      }

      switch(action){
        case 'SAVE':
          patch.draft=toJson(draft);
          patch.status='DRAFT';
          break;
        case 'SUBMIT':
          if(!['DRAFT','CHANGES'].includes(current.status))throw conflict();
          patch.status='REVIEW';
          patch.note='';
          break;
        case 'REQUEST_CHANGES':
        case 'APPROVE':
          if(current.status!=='REVIEW')throw conflict();
          patch.status=action==='APPROVE'?'READY':'CHANGES';
          patch.note=reason??'';
          break;
        case 'PUBLISH':
          if(current.status!=='READY')throw conflict();
          patch.status='PUBLISHED';
          patch.publishedAt=current.publishedAt??new Date();
          break;
        case 'UNPUBLISH':
        case 'ARCHIVE':
          if(action==='UNPUBLISH'&&!current.liveId)throw conflict();
          patch.liveId=null;
          patch.featured=false;
          if(action==='ARCHIVE'){patch.status='ARCHIVED';patch.note=reason??'';}
          else if(current.status==='PUBLISHED')patch.status='DRAFT';
          break;
        case 'RESTORE':
          patch.status='DRAFT';
          patch.note='';
          break;
        case 'PIN':
        case 'UNPIN':
          if(!current.liveId)throw conflict();
          if(action==='PIN'){
            await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${'blog-pin-'+current.locale}))`;
            await tx.blogTranslation.updateMany({where:{locale:current.locale,featured:true,id:{not:id}},data:{featured:false,version:{increment:1}}});
          }
          patch.featured=action==='PIN';
          break;
      }
      if(['SUBMIT','PUBLISH'].includes(action)){
        const revision=await tx.blogRevision.create({data:{translationId:id,actorId:actor.id,data:toJson(draft),mediaIds}});
        if(action==='PUBLISH')patch.liveId=revision.id;
      }
      const updated=await tx.blogTranslation.updateMany({where:{id,version},data:patch});
      if(updated.count!==1)throw conflict();
      await audit(tx,actor,id,action,reason);
      return detail(tx,actor,id);
    }).catch(error=>{
      if(error.code==='P2002')throw slugTaken();
      if(error.code==='P2034')throw conflict();
      throw error;
    });
  }
}
