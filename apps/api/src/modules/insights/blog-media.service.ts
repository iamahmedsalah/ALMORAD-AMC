import {randomUUID} from 'node:crypto';
import {BadRequestException,Inject,Injectable,NotFoundException,ServiceUnavailableException,StreamableFile} from '@nestjs/common';
import {v2 as cloudinary} from 'cloudinary';
import sharp from 'sharp';
import {z} from 'zod';
import {PrismaService} from '../../prisma/prisma.service.js';
import {idQuery,parse,scope,type Actor} from './validation.js';

const uploadInput=idQuery.extend({data:z.string().max(2800000)});

// Text articles work without media credentials. Never expose provider URLs to readers.
function mediaOptions() {
  const cloud_name=process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const api_key=process.env.CLOUDINARY_API_KEY?.trim();
  const api_secret=process.env.CLOUDINARY_API_SECRET?.trim();
  if(!cloud_name||!api_key||!api_secret)throw new ServiceUnavailableException('Media storage not configured');
  return {cloud_name,api_key,api_secret,resource_type:'image' as const,type:'authenticated' as const,secure:true};
}

export async function prepareImage(data:string) {
  const match=/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(data);
  if(!match)throw new BadRequestException('Expected PNG, JPEG or WebP');
  const bytes=Buffer.from(match[2]!,'base64');
  if(bytes.length>2097152)throw new BadRequestException('Image exceeds 2 MiB');
  try{
    const image=sharp(bytes,{limitInputPixels:24000000,failOn:'error'});
    const info=await image.metadata();
    if(info.format!==match[1]||(info.pages??1)>1)throw new Error();
    return await image.rotate().resize({width:1920,height:1920,fit:'inside',withoutEnlargement:true}).webp({quality:84}).toBuffer();
  }catch{throw new BadRequestException('Invalid image');}
}

@Injectable()
export class BlogMediaService {
  constructor(@Inject(PrismaService) private readonly db:PrismaService){}

  async upload(actor:Actor,input:unknown){
    const {id:translationId,data}=parse(uploadInput,input);
    const article=await this.db.blogTranslation.findFirst({where:{id:translationId,...scope(actor),status:{not:'ARCHIVED'}},select:{id:true}});
    if(!article)throw new NotFoundException();
    const options=mediaOptions();
    const id=randomUUID();
    const path='insights/'+id;
    const bytes=await prepareImage(data);
    try {
      const result=await cloudinary.uploader.upload(bytes,{
        ...options,public_id:path,filename:id+'.webp',overwrite:false,timeout:10000
      });
      if(result.public_id!==path||result.type!=='authenticated'||result.format!=='webp'||result.existing)
        throw new ServiceUnavailableException();
    }catch{
      throw new ServiceUnavailableException('Image upload unavailable');
    }
    try{
      await this.db.blogMedia.create({data:{id,translationId,uploaderId:actor.id,path},select:{id:true}});
    }catch(error){
      const cleanup={...options,invalidate:true,timeout:3000};
      await cloudinary.uploader.destroy(path,cleanup).catch(()=>undefined);
      throw error;
    }
    return {id,url:'/media/insights/'+id};
  }

  async image(input:unknown,actor?:Actor){
    const {id}=parse(idQuery,input);
    const media=await this.db.blogMedia.findFirst({where:{id,translation:actor?scope(actor):{live:{mediaIds:{has:id}}}},select:{path:true}});
    if(!media)throw new NotFoundException();
    const options=mediaOptions();
    try {
      const url=cloudinary.url(media.path,{...options,sign_url:true,format:'webp'});
      const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(10000)});
      if(response.status===404)throw new NotFoundException();
      if(!response.ok||response.headers.get('content-type')?.split(';')[0]!=='image/webp')
        throw new ServiceUnavailableException();
      return new StreamableFile(Buffer.from(await response.arrayBuffer()),{type:'image/webp'});
    }catch(error){
      if(error instanceof NotFoundException)throw error;
      throw new ServiceUnavailableException('Image unavailable');
    }
  }
}
