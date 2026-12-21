import {randomUUID} from 'node:crypto';
import {Inject,Injectable,NotFoundException} from '@nestjs/common';
import {readImage,removeImage,uploadImage} from '../cloud-images.js';
import {z} from 'zod';
import {PrismaService} from '../../prisma/prisma.service.js';
import {idQuery,parse,scope,type Actor} from './validation.js';

const uploadInput=idQuery.extend({data:z.string().max(2800000)});

@Injectable()
export class BlogMediaService {
  constructor(@Inject(PrismaService) private readonly db:PrismaService){}

  async upload(actor:Actor,input:unknown){
    const {id:translationId,data}=parse(uploadInput,input);
    const article=await this.db.blogTranslation.findFirst({where:{id:translationId,...scope(actor),status:{not:'ARCHIVED'}},select:{id:true}});
    if(!article)throw new NotFoundException();
    const id=randomUUID();
    const path=await uploadImage('insights',id,data);
    try{
      await this.db.blogMedia.create({data:{id,translationId,uploaderId:actor.id,path},select:{id:true}});
    }catch(error){
      await removeImage(path);
      throw error;
    }
    return {id,url:'/media/insights/'+id};
  }

  async image(input:unknown,actor?:Actor){
    const {id}=parse(idQuery,input);
    const media=await this.db.blogMedia.findFirst({where:{id,translation:actor?scope(actor):{live:{mediaIds:{has:id}}}},select:{path:true}});
    if(!media)throw new NotFoundException();
    return readImage(media.path);
  }
}
