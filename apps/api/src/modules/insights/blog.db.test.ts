import 'reflect-metadata';
import {randomUUID} from 'node:crypto';
import {afterAll,beforeAll,expect,it,vi} from 'vitest';
import {v2 as cloudinary} from 'cloudinary';
import sharp from 'sharp';
import {PrismaPg} from '@prisma/adapter-pg';
import {pillars,type Locale,type StaffRole} from '@amc/shared';
import type {BlogAction,BlogDetail,BlogDraft} from '@amc/shared/blog';
import {PrismaClient} from '../../generated/prisma/client.js';
import type {PrismaService} from '../../prisma/prisma.service.js';
import {PublicBlogService} from './public-blog.service.js';
import {StaffBlogService} from './staff-blog.service.js';
import {BlogMediaService} from './blog-media.service.js';
import {emptyDraft,type Actor} from './validation.js';

vi.mock('cloudinary',()=>({v2:{
  uploader:{upload:vi.fn(async(_bytes:Buffer,options:{public_id:string})=>({
    public_id:options.public_id,type:'authenticated',format:'webp'
  }))},
  url:vi.fn(()=> 'https://images.example.invalid/fixture.webp')
}}));
const value=process.env.TEST_DATABASE_URL;
if(!value)throw new Error('TEST_DATABASE_URL required');
const url=new URL(value);
if(process.env.NODE_ENV==='production'||!['localhost','127.0.0.1'].includes(url.hostname)||!url.pathname.endsWith('_test'))
  throw new Error('Isolated local *_test database required');
const db=new PrismaClient({adapter:new PrismaPg({connectionString:value})});
const client=db as unknown as PrismaService;
const staff=new StaffBlogService(client);
const publicSite=new PublicBlogService(client);
const images=new BlogMediaService(client);
const user=(role:StaffRole):Actor=>({id:randomUUID(),role});
const writer=user('RECEPTIONIST'),other=user('RECEPTIONIST'),manager=user('MANAGER'),admin=user('ADMIN');
const users=[writer,other,manager,admin];
const ids=users.map(u=>u.id);
beforeAll(async()=>{
  vi.stubEnv('CLOUDINARY_CLOUD_NAME','fixture');
  vi.stubEnv('CLOUDINARY_API_KEY','fixture');
  vi.stubEnv('CLOUDINARY_API_SECRET','fixture');
  vi.stubGlobal('fetch',vi.fn(async()=>new Response('fixture',{headers:{'content-type':'image/webp'}})));
  await db.staffUser.createMany({data:users.map(u=>({...u,email:u.id+'@example.invalid'}))});
});
afterAll(async()=>{
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  const own={creatorId:{in:ids}};
  const owned={translation:own};
  await db.blogTranslation.updateMany({where:own,data:{liveId:null,featured:false}});
  await db.blogSlug.deleteMany({where:owned});
  await db.blogMedia.deleteMany({where:owned});
  await db.blogRevision.deleteMany({where:owned});
  await db.blogTranslation.deleteMany({where:own});
  await db.blogPost.deleteMany({where:{authorId:{in:ids}}});
  await db.staffAuditEvent.deleteMany({where:{actorId:{in:ids}}});
  await db.staffUser.deleteMany({where:{id:{in:ids}}});
  await db.$disconnect();
});
const create=(locale:Locale='en',postId?:string,idempotencyKey:string=randomUUID())=>
  staff.create(writer,{locale,postId,idempotencyKey});
const save=(item:BlogDetail,draft:BlogDraft,actor=writer)=>
  staff.change(actor,{id:item.id,version:item.version,draft},true);
const act=(item:BlogDetail,action:BlogAction,actor=admin,reason?:string)=>
  staff.change(actor,{id:item.id,version:item.version,action,reason},false);
const content=(slug:string):BlogDraft=>({
  ...emptyDraft(),title:'Sample '+slug,slug,summary:'Test summary',pillar:pillars[0]!.id,
  content:{type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'Test content'}]}]}
});
const publish=async(item:BlogDetail)=>act(await act(await act(item,'SUBMIT',writer),'APPROVE',manager),'PUBLISH');

it('scopes staff access, prevents duplicate creation and rejects stale writes and self-publishing',async()=>{
  const key=randomUUID();
  const initial=await create('en',undefined,key);
  const {id}=initial;
  expect((await create('en',undefined,key)).id).toBe(id);
  await expect(staff.detail(other,{id})).rejects.toMatchObject({status:404});
  await expect(staff.create(other,{postId:initial.postId,locale:'ar',idempotencyKey:randomUUID()})).rejects.toMatchObject({status:404});
  await expect(act(initial,'SUBMIT',writer)).rejects.toMatchObject({status:400});
  const draft=content(randomUUID());
  await expect(save(initial,{...draft,byline:'Unapproved'})).rejects.toMatchObject({status:403});
  const writes=await Promise.allSettled([save(initial,draft),save(initial,draft,manager)]);
  expect(writes.filter(w=>w.status==='fulfilled')).toHaveLength(1);
  expect(writes.find(w=>w.status==='rejected')).toMatchObject({reason:{status:409}});
  const current=await staff.detail(writer,{id});
  expect((await staff.list(other,{search:draft.slug})).total).toBe(0);
  expect((await staff.list(manager,{search:draft.slug})).total).toBe(1);
  await expect(act(current,'PUBLISH')).rejects.toMatchObject({status:409});
  const submitted=await act(current,'SUBMIT',writer);
  await expect(act(submitted,'APPROVE',writer)).rejects.toMatchObject({status:403});
  await expect(act(submitted,'REQUEST_CHANGES',manager)).rejects.toMatchObject({status:400});
  const returned=await act(submitted,'REQUEST_CHANGES',manager,'Edit the summary');
  expect(returned.status).toBe('CHANGES');
  expect(returned.history.some(e=>e.action==='SUBMIT')).toBe(true);
  const ready=await act(await act(returned,'SUBMIT',writer),'APPROVE',manager);
  await expect(act(ready,'PUBLISH',manager)).rejects.toMatchObject({status:403});
  await expect(act(ready,'ARCHIVE',manager,'Testing')).rejects.toMatchObject({status:403});
  expect((await save(ready,draft)).status).toBe('DRAFT');
});

it('keeps revisions private, resolves translated slugs and removes public media and links on archive',async()=>{
  const original=await create();
  const slug=randomUUID(),query={locale:'en',slug};
  const png=await sharp({create:{width:32,height:32,channels:3,background:'white'}}).png().toBuffer();
  const upload={id:original.id,data:'data:image/png;base64,'+png.toString('base64')};
  await expect(images.upload(other,upload)).rejects.toMatchObject({status:404});
  expect(cloudinary.uploader.upload).not.toHaveBeenCalled();
  const {id:coverId}=await images.upload(writer,upload);
  const media=await db.blogMedia.findUniqueOrThrow({where:{id:coverId}});
  expect(media).toMatchObject({uploaderId:writer.id,translationId:original.id,path:'insights/'+coverId});
  const draft={...content(slug),coverId,coverAlt:'Sample cover'};
  const saved=await save(original,draft);
  await expect(images.image({id:coverId})).rejects.toMatchObject({status:404});
  await expect(images.image({id:coverId},other)).rejects.toMatchObject({status:404});
  expect(cloudinary.url).not.toHaveBeenCalled();
  expect(await images.image({id:coverId},writer)).toBeTruthy();
  await expect(publicSite.article(query)).rejects.toMatchObject({status:404});
  const live=await publish(saved);
  expect(await images.image({id:coverId})).toBeTruthy();
  expect((await publicSite.list({locale:'en',search:slug.toUpperCase(),pillar:draft.pillar})).total).toBe(1);
  const changed=await save(live,{...draft,slug:'new-'+slug,title:'Unpublished changes'});
  expect((await publicSite.article(query)).article.title).toBe(draft.title);
  expect((await publicSite.resolve(query)).alternateSlug).toBeNull();
  const translated=await create('ar',original.postId);
  await expect(save(translated,draft)).rejects.toMatchObject({status:400});
  const arabicSlug='مقال-'+slug;
  const ar=await publish(await save(translated,content(arabicSlug)));
  const update=await publish(changed);
  expect(await publicSite.resolve(query)).toEqual({slug:'new-'+slug,alternateSlug:arabicSlug});
  expect((await publicSite.article(query)).redirect).toBe('new-'+slug);
  const site=await publicSite.sitemap();
  expect(site.find(e=>e.slug===arabicSlug)?.alternateSlug).toBe('new-'+slug);
  expect(site.some(e=>e.slug===slug)).toBe(false);
  const second=await create();
  await expect(save(second,content(slug))).rejects.toMatchObject({status:409});
  await act(update,'PIN');
  const pinned=await act(await publish(await save(second,content('another-'+slug))),'PIN');
  expect((await publicSite.list({locale:'en',limit:3})).items[0]?.id).toBe(pinned.id);
  await act(ar,'UNPUBLISH');
  expect((await publicSite.resolve(query)).alternateSlug).toBeNull();
  const current=await staff.detail(admin,{id:original.id});
  expect(current.featured).toBe(false);
  await expect(act(current,'ARCHIVE',admin,'x')).rejects.toMatchObject({status:400});
  await expect(staff.selection(manager,{filters:{}})).rejects.toMatchObject({status:403});
  const selection=await staff.selection(admin,{filters:{locale:current.locale}});
  expect(selection.items).toContainEqual({id:current.id,version:current.version,affected:true});
  const archived=await act(current,'ARCHIVE',admin);
  expect(archived.note).toBe('');
  await expect(publicSite.resolve(query)).rejects.toMatchObject({status:404});
  await expect(images.image({id:coverId})).rejects.toMatchObject({status:404});
  expect(cloudinary.url).toHaveBeenCalledTimes(2);
  expect(await act(archived,'RESTORE')).toMatchObject({status:'DRAFT',live:false});
});
