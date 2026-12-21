import {BadRequestException} from '@nestjs/common';
import sharp from 'sharp';

export async function prepareImage(data:string, target:'article'|'avatar'='article') {
  const match=/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(data);
  if(!match)throw new BadRequestException('Expected PNG, JPEG or WebP');
  const bytes=Buffer.from(match[2]!,'base64');
  if(bytes.length>2097152)throw new BadRequestException('Image exceeds 2 MiB');
  try{
    const image=sharp(bytes,{limitInputPixels:24000000,failOn:'error'});
    const info=await image.metadata();
    if(info.format!==match[1]||(info.pages??1)>1)throw new Error();
    if(target==='avatar')return await image.rotate().resize(96,96,{fit:'cover'}).webp({quality:84}).toBuffer();
    return await image.rotate().resize({width:1920,height:1920,fit:'inside',withoutEnlargement:true}).webp({quality:84}).toBuffer();
  }catch{throw new BadRequestException('Invalid image');}
}
