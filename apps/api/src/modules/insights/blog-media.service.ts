import {randomUUID} from 'node:crypto';
import {BadRequestException,Inject,Injectable,NotFoundException,ServiceUnavailableException,StreamableFile} from '@nestjs/common';
import {get,put,del} from '@vercel/blob';
import sharp from 'sharp';
import {z} from 'zod';
import {PrismaService} from '../../prisma/prisma.service.js';
import {idQuery,parse,scope,type Actor} from './validation.js';

const uploadInput=idQuery.extend({data:z.string().max(2800000)});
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
    if(!process.env.BLOG_BLOB_READ_WRITE_TOKEN)throw new ServiceUnavailableException('Media storage not configured');
    const id=randomUUID();
    const bytes=await prepareImage(data);
    const token=process.env.BLOG_BLOB_READ_WRITE_TOKEN;
    const blob=await put('insights/'+id+'.webp',bytes,{access:'private',contentType:'image/webp',token});
    try{
      await this.db.blogMedia.create({data:{id,translationId,uploaderId:actor.id,path:blob.pathname}});
    }catch(error){
      await del(blob.url,{token}).catch(()=>undefined);
      throw error;
    }
    return {id,url:'/media/insights/'+id};
  }

  async image(input:unknown,actor?:Actor){
    const {id}=parse(idQuery,input);
    const media=await this.db.blogMedia.findFirst({where:{id,translation:actor?scope(actor):{live:{mediaIds:{has:id}}}},select:{path:true}});
    if(!media)throw new NotFoundException();
    const token=process.env.BLOG_BLOB_READ_WRITE_TOKEN;
    if(!token)throw new ServiceUnavailableException();
    const blob=await get(media.path,{access:'private',token});
    if(!blob||blob.statusCode!==200)throw new NotFoundException();
    return new StreamableFile(Buffer.from(await new Response(blob.stream).arrayBuffer()),{type:'image/webp'});
  }
}
