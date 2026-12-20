import {publicLocale} from '@/lib/public-page';
import {BlogWorkspace} from '@/features/blog/workspace';

export const dynamic = 'force-dynamic';
export const metadata = {title:'Articles | ALMORAD AMC', robots:{index:false, follow:false}};

export default async function Page({params}: {params: Promise<{locale:string}>}) {
  return <BlogWorkspace locale={await publicLocale(params)} />;
}
