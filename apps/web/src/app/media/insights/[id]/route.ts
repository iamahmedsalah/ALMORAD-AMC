import {NextRequest} from 'next/server';
import {forward} from '@/lib/server/api-proxy';

export async function GET(request:NextRequest,{params}:{params:Promise<{id:string}>}){
  const url=request.nextUrl.clone();
  url.search=new URLSearchParams({id:(await params).id}).toString();
  return forward(new NextRequest(url,{headers:request.headers}),'image','insights');
}
