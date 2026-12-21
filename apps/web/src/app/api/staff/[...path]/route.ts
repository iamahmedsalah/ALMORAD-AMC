import {revalidatePath,revalidateTag} from 'next/cache';
import type {NextRequest} from 'next/server';
import {forward} from '@/lib/server/api-proxy';
export const dynamic='force-dynamic';
export const runtime='nodejs';
async function proxy(request:NextRequest,{params}:{params:Promise<{path:string[]}>}){
  const endpoint=(await params).path.join('/');
  const response=await forward(request,endpoint,'staff');
  if(response.ok&&(endpoint==='insights/action'||endpoint==='insights/bulk-delete')){
    revalidateTag('insights',{expire:0});
    revalidatePath('/[locale]','page');
    revalidatePath('/[locale]/insights','page');
    revalidatePath('/[locale]/insights/[slug]','page');
    revalidatePath('/sitemap.xml');
  }
  return response;
}
export {proxy as GET,proxy as POST};
