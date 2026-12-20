import 'reflect-metadata';
import {randomUUID} from 'node:crypto';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {v2 as cloudinary} from 'cloudinary';
import sharp from 'sharp';
import type {PrismaService} from '../../prisma/prisma.service.js';
import {BlogMediaService} from './blog-media.service.js';

const writer={id:randomUUID(),role:'RECEPTIONIST' as const};
const id=randomUUID();
const path='insights/'+id;
const create=vi.fn();
const media=new BlogMediaService({
  blogTranslation:{findFirst:async()=>({id})},
  blogMedia:{findFirst:async()=>({path}),create}
} as unknown as PrismaService);

beforeEach(()=>{
  vi.stubEnv('CLOUDINARY_CLOUD_NAME','test-cloud');
  vi.stubEnv('CLOUDINARY_API_KEY','fixture-key');
  vi.stubEnv('CLOUDINARY_API_SECRET','fixture-secret');
  vi.stubGlobal('fetch',vi.fn());
  vi.spyOn(cloudinary.uploader,'upload').mockRejectedValue(new Error('provider error fixture-secret'));
  vi.spyOn(cloudinary.uploader,'destroy').mockResolvedValue({result:'ok'});
  create.mockReset();
});
afterEach(()=>{
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('requires all three keys before contacting Cloudinary',async()=>{
  vi.stubEnv('CLOUDINARY_API_SECRET',' ');
  await expect(media.upload(writer,{id,data:''})).rejects.toMatchObject({status:503});
  await expect(media.image({id})).rejects.toMatchObject({status:503});
  expect(cloudinary.uploader.upload).not.toHaveBeenCalled();
  expect(fetch).not.toHaveBeenCalled();
});

it('signs an authenticated WebP request with the real SDK and serves bytes only',async()=>{
  vi.mocked(fetch).mockResolvedValue(new Response('webp fixture',{headers:{'content-type':'image/webp'}}));
  const file=await media.image({id});
  const url=new URL(String(vi.mocked(fetch).mock.calls[0]![0]));
  expect(url.origin).toBe('https://res.cloudinary.com');
  expect(url.pathname).toMatch(/^\/test-cloud\/image\/authenticated\/s--[\w-]+--\//);
  expect(url.pathname.endsWith('/'+path+'.webp')).toBe(true);
  expect(url.href).not.toContain('fixture-secret');
  expect(file.getHeaders().type).toBe('image/webp');
  expect(file.getHeaders().length).toBe(12);
});

it('keeps missing assets distinct from provider failures and rejects invalid image responses',async()=>{
  vi.mocked(fetch).mockResolvedValueOnce(new Response(null,{status:404}))
    .mockResolvedValueOnce(new Response('not an image'))
    .mockRejectedValueOnce(new Error('private signed URL'));
  await expect(media.image({id})).rejects.toMatchObject({status:404});
  await expect(media.image({id})).rejects.toMatchObject({status:503});
  await expect(media.image({id})).rejects.toMatchObject({status:503,message:'Image unavailable'});
});

async function input(){
  const png=await sharp({create:{width:8,height:8,channels:3,background:'white'}}).png().toBuffer();
  return {id,data:'data:image/png;base64,'+png.toString('base64')};
}

it('does not persist a failed upload or expose the provider error',async()=>{
  await expect(media.upload(writer,await input())).rejects.toMatchObject({status:503,message:'Image upload unavailable'});
  expect(create).not.toHaveBeenCalled();
  expect(cloudinary.uploader.destroy).not.toHaveBeenCalled();
});

it('cleans up the authenticated asset when database persistence fails',async()=>{
  vi.mocked(cloudinary.uploader.upload).mockImplementationOnce(async(bytes,options)=>{
    expect((await sharp(bytes as Buffer).metadata()).format).toBe('webp');
    return {public_id:options.public_id,type:'authenticated',format:'webp'};
  });
  create.mockRejectedValueOnce(new Error('database failure'));
  await expect(media.upload(writer,await input())).rejects.toThrow('database failure');
  const saved=create.mock.calls[0]![0].data;
  expect(saved.path).toBe('insights/'+saved.id);
  expect(cloudinary.uploader.upload).toHaveBeenCalledWith(expect.any(Buffer),expect.objectContaining({
    public_id:saved.path,overwrite:false,type:'authenticated',resource_type:'image'
  }));
  expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(saved.path,expect.objectContaining({
    type:'authenticated',invalidate:true
  }));
});
