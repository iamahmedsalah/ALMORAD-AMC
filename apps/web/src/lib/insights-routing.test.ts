import {NextRequest,NextResponse} from 'next/server';
import {afterEach,expect,it,vi} from 'vitest';
import {forward} from './server/api-proxy';
import proxy from '../proxy';

vi.mock('next-intl/middleware',()=>({
  default:()=>()=>new Response(null,{headers:{link:'</en/insights/example>; rel="alternate"'}})
}));
vi.mock('./server/api-proxy',()=>({forward:vi.fn()}));
afterEach(()=>vi.clearAllMocks());
const origin='https://almorad-amc.com';
const request=(path:string)=>new NextRequest(origin+path);

it('keeps old slugs on the same domain with a permanent redirect and the original query',async()=>{
  vi.mocked(forward).mockResolvedValueOnce(NextResponse.json({slug:'current',alternateSlug:null}));
  const response=await proxy(request('/en/insights/old?source=blog'));
  expect(response.status).toBe(301);
  expect(response.headers.get('location')).toBe(origin+'/en/insights/current?source=blog');
});

it('switches to a published translation or the requested language index',async()=>{
  for(const alternateSlug of ['مقال',null]){
    vi.mocked(forward).mockResolvedValueOnce(NextResponse.json({slug:'article',alternateSlug}));
    const response=await proxy(request('/ar/insights/article?from=en'));
    expect(response.status).toBe(307);
    expect(decodeURIComponent(response.headers.get('location')!)).toBe(origin+'/ar/insights'+(alternateSlug?'/'+alternateSlug:''));
    expect(vi.mocked(forward).mock.lastCall?.[0].nextUrl.searchParams.get('locale')).toBe('en');
  }
});

it('does not infer a translation from an identical slug or look up unrelated URLs',async()=>{
  vi.mocked(forward).mockResolvedValueOnce(NextResponse.json({slug:'مقال',alternateSlug:null}));
  const response=await proxy(request('/ar/insights/'+encodeURIComponent('مقال')));
  expect(response.headers.get('link')).toBeNull();
  await proxy(request('/ar/services'));
  expect(forward).toHaveBeenCalledTimes(1);
});
