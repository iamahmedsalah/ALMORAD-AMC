import {NotFoundException,ServiceUnavailableException,StreamableFile} from '@nestjs/common';
import {v2 as cloudinary} from 'cloudinary';
import {prepareImage} from './prepare-image.js';

function mediaOptions() {
  const cloud_name=process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const api_key=process.env.CLOUDINARY_API_KEY?.trim();
  const api_secret=process.env.CLOUDINARY_API_SECRET?.trim();
  if(!cloud_name||!api_key||!api_secret)throw new ServiceUnavailableException('Media storage not configured');
  return {cloud_name,api_key,api_secret,resource_type:'image' as const,type:'authenticated' as const,secure:true};
}

export async function uploadImage(folder:'insights'|'mora',id:string,data:string){
    const options=mediaOptions();
    const path=folder+'/'+id;
    const bytes=await prepareImage(data,folder==='mora'?'avatar':'article');
    try {
      const result=await cloudinary.uploader.upload(bytes,{
        ...options,public_id:path,filename:id+'.webp',overwrite:false,timeout:10000
      });
      if(result.public_id!==path||result.type!=='authenticated'||result.format!=='webp'||result.existing)
        throw new ServiceUnavailableException();
    }catch{
      throw new ServiceUnavailableException('Image upload unavailable');
    }
    return path;
}

export async function removeImage(path:string){
  try{
    const cleanup={...mediaOptions(),invalidate:true,timeout:3000};
    await cloudinary.uploader.destroy(path,cleanup);
  }catch{
    console.warn('Cloudinary image cleanup unavailable');
  }
}

export async function readImage(path:string){
    const options=mediaOptions();
    try {
      const url=cloudinary.url(path,{...options,sign_url:true,format:'webp'});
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
