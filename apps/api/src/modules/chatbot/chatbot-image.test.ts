import 'reflect-metadata';
import {randomUUID} from 'node:crypto';
import sharp from 'sharp';
import {v2 as cloudinary} from 'cloudinary';
import {afterEach,beforeEach,it,vi,expect} from 'vitest';
import type {PrismaService} from '../../prisma/prisma.service.js';
import type {StaffRequest} from '../auth/session.guard.js';
import type {ChatReplyService} from './chat-reply.service.js';
import {ChatbotSettingsController,PublicChatbotController} from './chatbot-settings.controller.js';

const request={staff:{id:randomUUID()}} as StaffRequest;
const previous=randomUUID();
function fixture(){
  const audit=vi.fn();
  let current:string|null=previous;
  const chatbotSettings={
    findUniqueOrThrow:async()=>({enabled:true,headerImage:current}),
    updateMany:vi.fn(async({where,data}:{where:{headerImage:string|null};data:{headerImage:string|null}})=>{
      if(current!==where.headerImage)return {count:0};
      current=data.headerImage;
      return {count:1};
    })
  };
  const tx={chatbotSettings,staffAuditEvent:{create:audit}};
  const db={...tx,$transaction:(work:(arg:typeof tx)=>Promise<unknown>)=>work(tx)} as unknown as PrismaService;
  return {controller:new ChatbotSettingsController(db),audit,chatbotSettings};
}

beforeEach(()=>{
  vi.stubEnv('CLOUDINARY_CLOUD_NAME','test-cloud');
  vi.stubEnv('CLOUDINARY_API_KEY','fixture-key');
  vi.stubEnv('CLOUDINARY_API_SECRET','fixture-secret');
  vi.spyOn(cloudinary.uploader,'upload').mockImplementation(async(_bytes,options)=>({
    public_id:options.public_id,type:'authenticated',format:'webp'
  }));
  vi.spyOn(cloudinary.uploader,'destroy').mockResolvedValue({result:'ok'});
});
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllEnvs();});
async function picture(){
  const bytes=await sharp({create:{width:150,height:108,channels:3,background:'white'}}).png().toBuffer();
  return 'data:image/png;base64,'+bytes.toString('base64');
}

it('saves a cropped authenticated WebP, records only the change and removes the old image',async()=>{
  const {controller,audit}=fixture();
  const result=await controller.image(request,{image:await picture(),previous});
  const {headerImage}=await controller.get() as {headerImage:string};
  expect(result).toEqual({enabled:true,headerImage});
  expect(headerImage).not.toEqual(previous);
  const [bytes,options]=vi.mocked(cloudinary.uploader.upload).mock.calls[0]!;
  expect(options).toMatchObject({public_id:'mora/'+headerImage,type:'authenticated',overwrite:false});
  expect(await sharp(bytes as Buffer).metadata()).toMatchObject({width:96,height:96,format:'webp'});
  expect(audit).toHaveBeenCalledWith({data:{actorId:request.staff!.id,action:'CHATBOT_SETTINGS_UPDATED',details:{headerImage:'updated'}}});
  expect(cloudinary.uploader.destroy).toHaveBeenCalledWith('mora/'+previous,expect.objectContaining({invalidate:true}));
  await expect(controller.image(request,{image:null,previous:headerImage})).resolves.toEqual({enabled:true});
  expect(cloudinary.uploader.destroy).toHaveBeenCalledWith('mora/'+headerImage,expect.anything());
});

it('rejects bad content and provider failure without changing the active image',async()=>{
  const {controller,chatbotSettings}=fixture();
  await expect(controller.image(request,{image:'data:image/svg+xml;base64,AAAA',previous})).rejects.toMatchObject({status:400});
  expect(cloudinary.uploader.upload).not.toHaveBeenCalled();
  vi.mocked(cloudinary.uploader.upload).mockRejectedValueOnce(new Error('provider details'));
  await expect(controller.image(request,{image:await picture(),previous})).rejects.toMatchObject({status:503,message:'Image upload unavailable'});
  expect(chatbotSettings.updateMany).not.toHaveBeenCalled();
  expect(cloudinary.uploader.destroy).not.toHaveBeenCalled();
});

it('cleans up a stale upload and prevents access to retired or disabled images',async()=>{
  const {controller}=fixture();
  const stale=randomUUID();
  await expect(controller.image(request,{image:await picture(),previous:stale})).rejects.toMatchObject({status:409});
  const path=vi.mocked(cloudinary.uploader.upload).mock.calls[0]![1]!.public_id;
  expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(path,expect.anything());
  await expect(controller.header(stale)).rejects.toMatchObject({status:404});
  const chat=new PublicChatbotController({status:async()=>({enabled:false,headerImage:previous})} as unknown as ChatReplyService);
  await expect(chat.header(previous)).rejects.toMatchObject({status:404});
});
