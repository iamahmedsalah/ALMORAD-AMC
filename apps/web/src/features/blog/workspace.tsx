'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import {useEffect,useRef,useState} from 'react';
import {can, type Locale} from '@amc/shared';
import type {BlogDetail,BlogList,BlogStatus} from '@amc/shared/blog';
import {appointmentDate,bookingFetch} from '@/features/booking/helpers';
import {StaffWorkspaceShell,type StaffIdentity} from '@/features/booking/staff-shell';
import {IconButton} from '@/components/ui/animated-icon';
import {Dialog,DialogContent} from '@/components/ui/dialog';
import {SolarIcon} from '@/components/ui/solar-icon';
import {EmptyState,SkeletonList} from '@/components/ui/staff-primitives';
import {errorMessage,staffImage,statusLabels} from './labels';
import './workspace.css';

const ArticleEditor = dynamic(()=>import('./article-editor').then(m=>m.ArticleEditor), {
  loading:()=> <SkeletonList rows={2}/>
});

export function BlogWorkspace({locale}:{locale:Locale}) {
  return <StaffWorkspaceShell locale={locale} view="insights">
    {identity=><Articles locale={locale} identity={identity}/>}
  </StaffWorkspaceShell>;
}

function Articles({locale,identity}:{locale:Locale;identity:StaffIdentity}) {
  const ar=locale==='ar';
  const labels=statusLabels(ar);
  const reviewer=can(identity.staff.role,'blog:review');
  const [query,setQuery]=useState({page:1,status:'',locale:'',mine:false,search:''});
  const [loading,setLoading]=useState(true);
  const [result,setResult]=useState<BlogList>();
  const [failed,setFailed]=useState('');
  const [editor,setEditor]=useState<BlogDetail>();
  const [creating,setCreating]=useState<Locale>();
  const [opening,setOpening]=useState('');
  const [openError,setOpenError]=useState('');
  const trigger=useRef<HTMLElement|null>(null);
  const createKey=useRef('');

  function filter(change:Partial<typeof query>) {
    setLoading(true);
    setQuery(current=>({...current,page:1,...change}));
  }

  useEffect(()=>{
    const abort=new AbortController();
    const params=new URLSearchParams({page:String(query.page)});
    if(query.search)params.set('search',query.search);
    if(query.status)params.set('status',query.status);
    if(query.locale)params.set('locale',query.locale);
    if(query.mine)params.set('mine','true');
    void bookingFetch<BlogList>('staff/insights?'+params,undefined,undefined,abort.signal)
      .then(data=>{
        if(abort.signal.aborted)return;
        if(!data.items.length&&query.page>1){
          setQuery({...query,page:query.page-1});
          return;
        }
        setFailed('');
        setResult(data);
        setLoading(false);
      }).catch(error=>{
        if(abort.signal.aborted)return;
        setFailed(errorMessage(ar,error));
        setLoading(false);
      });
    return ()=>abort.abort();
  },[query,ar]);

  async function open(id:string,language?:Locale,postId?:string) {
    if(opening)return;
    setOpening(id||'new');
    setOpenError('');
    try {
      const detail = language
        ? await bookingFetch<BlogDetail>('staff/insights/create',{locale:language,postId,idempotencyKey:createKey.current||=crypto.randomUUID()},identity.csrfToken)
        : await bookingFetch<BlogDetail>('staff/insights/detail?id='+encodeURIComponent(id));
      setCreating(undefined);
      setEditor(detail);
      createKey.current='';
    } catch(error) {
      setOpenError(errorMessage(ar,error));
    } finally {
      setOpening('');
    }
  }

  function close() {
    setEditor(undefined);
    setCreating(undefined);
    setOpenError('');
    createKey.current='';
    filter({page:query.page});
    requestAnimationFrame(()=>trigger.current?.focus());
  }
  const statuses=(Object.keys(labels) as BlogStatus[]).filter(s=>s!=='ARCHIVED'||can(identity.staff.role,'blog:delete'));
  const count=result&&statuses.reduce((sum,s)=>s==='ARCHIVED'?sum:sum+(result.counts[s]??0),0);
  const openAlert=openError&&<p className="bw-alert" role="alert">{openError}</p>;
  const disabled=!!opening||!!creating||!!editor;

  return <div className="bw">
    <div className="bw-head">
      <h2>{reviewer?(ar?'مقالات الفريق':'Team articles'):(ar?'مقالاتي':'My articles')}</h2>
      <button type="button" className="button button-primary" disabled={disabled} onClick={event=>{
        trigger.current=event.currentTarget;
        setOpenError('');
        setCreating(locale);
      }}>
        <SolarIcon name="add-circle-linear"/>{ar?'مقال جديد':'New article'}
      </button>
    </div>
    <div className="bw-filters" role="group" aria-label={ar?'حالة المقال':'Article status'}>
      {['',...statuses].map(status=><button key={status} type="button" aria-pressed={query.status===status}
        onClick={()=>filter({status})}>
        {status?labels[status as BlogStatus]:ar?'الكل':'All'}
        {result&&<span>{status?result.counts[status as BlogStatus]??0:count}</span>}
      </button>)}
    </div>
    <form className="bw-toolbar" role="search" onSubmit={e=>{
      e.preventDefault();
      filter({search:String(new FormData(e.currentTarget).get('search')||'').trim()});
    }}>
      <div className="bw-search">
        <input name="search" type="search" maxLength={120} placeholder={ar?'بحث بالعنوان أو الكاتب':'Search title or author'} aria-label={ar?'بحث بالعنوان أو الكاتب':'Search title or author'}/>
        <IconButton type="submit" name="arrow-right-linear" label={ar?'بحث':'Search'} className="directional-control"/>
      </div>
      <select aria-label={ar?'لغة المقال':'Article language'} value={query.locale} onChange={e=>filter({locale:e.target.value})}>
        <option value="">{ar?'كل اللغات':'All languages'}</option>
        <option value="ar">العربية</option><option value="en">English</option>
      </select>
      {reviewer&&<label className="bw-check"><input type="checkbox" checked={query.mine} onChange={e=>filter({mine:e.target.checked})}/>{ar?'مقالاتي فقط':'My articles'}</label>}
      <IconButton name="refresh-linear" label={ar?'تحديث':'Refresh'} className={'button button-secondary '+(loading?'is-spinning':'')} disabled={loading} aria-busy={loading} onClick={()=>filter({page:query.page})}/>
    </form>

    {failed&&<p role="alert" className="bw-alert">{failed} {result&&(ar?'المعروض هو آخر نتائج محفوظة.':'Showing the last available results.')}</p>}
    {!editor&&!creating&&openAlert}
    <div role="status" className="sr-only">{loading||opening?(ar?'جارٍ التحميل':'Loading'):''}</div>
    <div aria-busy={loading||!!opening}>
      {!result&&loading&&<SkeletonList rows={4}/>}
      {result&&(!result.items.length?<EmptyState icon="document-text-linear"
        title={ar?'لا توجد مقالات هنا':'No articles here'}
        description={ar?'غيّر الفلاتر أو ابدأ مسودة جديدة.':'Adjust your filters or start a new draft.'}/>:
        <ul className="bw-list">
          {result.items.map(item=><li key={item.id}>
            <button type="button" className="bw-row" disabled={disabled} aria-busy={opening===item.id}
              onClick={e=>{trigger.current=e.currentTarget;void open(item.id);}}>
              <span className="bw-thumb">{item.coverId
                ?<Image unoptimized src={staffImage(item.coverId)} alt="" width={112} height={72}/>
                :<SolarIcon name="document-text-linear"/>}</span>
              <span className="bw-headline">
                <strong dir="auto">{item.title||(ar?'مسودة بلا عنوان':'Untitled draft')}</strong>
                <small><bdi>{item.authorName}</bdi> · {item.locale==='ar'?'العربية':'English'}</small>
              </span>
              <span className="bw-state" data-status={item.status}>
                {item.featured&&<><SolarIcon name="star-linear"/><span className="sr-only">{ar?'مثبت':'Featured'}</span></>}
                {item.status==='DRAFT'?(ar?'مسودة':'Draft'):labels[item.status]}
                {item.live&&item.status!=='PUBLISHED'&&(ar?' · نسخة منشورة':' · Live version')}
              </span>
              <time dateTime={item.updatedAt}>{appointmentDate(item.updatedAt,locale,'Africa/Cairo')}</time>
              <SolarIcon name={opening===item.id?'refresh-linear':'alt-arrow-right-linear'} className={opening===item.id?'is-spinning':'directional-icon'}/>
            </button>
          </li>)}
        </ul>)}
      {result&&result.total>20&&<div className="staff-pagination">
        <button className="button button-secondary" disabled={loading||query.page===1} onClick={()=>filter({page:query.page-1})}>{ar?'السابق':'Previous'}</button>
        <bdi>{query.page} / {Math.ceil(result.total/20)}</bdi>
        <button className="button button-secondary" disabled={loading||query.page*20>=result.total} onClick={()=>filter({page:query.page+1})}>{ar?'التالي':'Next'}</button>
      </div>}
    </div>

    <Dialog open={!!creating} onOpenChange={value=>{if(!value&&!opening)close();}}>
      <DialogContent locale={locale} title={ar?'مقال جديد':'New article'} className="bw bw-small">
        <form className="bw-stack" onSubmit={event=>{event.preventDefault();void open('',creating);}}>
          <label>{ar?'لغة المقال':'Article language'}
            <select disabled={!!opening} value={creating} onChange={e=>{createKey.current='';setCreating(e.target.value as Locale);}}>
              <option value="ar">العربية</option><option value="en">English</option>
            </select>
          </label>
          {openAlert}
          <button type="submit" className="button button-primary" aria-busy={!!opening} disabled={!!opening}>
            {opening?(ar?'جارٍ الإنشاء':'Creating…'):(ar?'إنشاء مسودة':'Create draft')}
          </button>
        </form>
      </DialogContent>
    </Dialog>
    {editor&&<ArticleEditor key={editor.id+':'+editor.version} initial={editor} locale={locale} identity={identity} close={close}
      opening={!!opening} openError={openError} open={open}/>}
  </div>;
}
