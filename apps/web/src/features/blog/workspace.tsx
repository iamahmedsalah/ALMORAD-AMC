'use client';

import {SelectionBar,useSelection,validateReason} from '@/features/staff/selection';
import {AppSelect} from '@/components/ui/app-select';
import {Popover,PopoverTrigger,PopoverContent} from '@/components/ui/popover';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import {useEffect,useRef,useState} from 'react';
import {can, type Locale} from '@amc/shared';
import type {BlogAction,BlogDetail,BlogList,BlogStatus,BlogRow} from '@amc/shared/blog';
import {appointmentDate,bookingFetch,BookingError} from '@/features/booking/helpers';
import {StaffWorkspaceShell,type StaffIdentity} from '@/features/booking/staff-shell';
import {IconButton} from '@/components/ui/animated-icon';
import {Dialog,DialogContent} from '@/components/ui/dialog';
import {SolarIcon} from '@/components/ui/solar-icon';
import {EmptyState,SkeletonList} from '@/components/ui/staff-primitives';
import {articleActions,actionIcons,actionLabels,errorMessage,needsConfirmation,staffImage,statusIcons,statusLabels} from './labels';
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
  const [preview,setPreview]=useState(false);
  const [pending,setPending]=useState<Record<string,BlogAction>>({});
  const active=useRef(new Set<string>());
  const [notice,setNotice]=useState('');
  const filters=new URLSearchParams();
  if(query.search)filters.set('search',query.search);
  if(query.status)filters.set('status',query.status);
  if(query.locale)filters.set('locale',query.locale);
  if(query.mine)filters.set('mine','true');
  const scope=filters.toString();
  const selection=useSelection(scope);
  const removable=can(identity.staff.role,'blog:delete')&&query.status!=='ARCHIVED';
  const languages=[{value:'ar',label:'العربية'},{value:'en',label:'English'}];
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
    setNotice('');
    setQuery(current=>({...current,page:1,...change}));
  }

  useEffect(()=>{
    const abort=new AbortController();
    const params=new URLSearchParams(scope);
    params.set('page',String(query.page));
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
  },[query,ar,scope]);

  async function open(id:string,language?:Locale,postId?:string,showPreview=false) {
    if(opening)return;
    setOpening(id||'new');
    setOpenError('');
    try {
      const detail = language
        ? await bookingFetch<BlogDetail>('staff/insights/create',{locale:language,postId,idempotencyKey:createKey.current||=crypto.randomUUID()},identity.csrfToken)
        : await bookingFetch<BlogDetail>('staff/insights/detail?id='+encodeURIComponent(id));
      if(editor)selection.toggle([editor],false);
      setPreview(showPreview);
      setCreating(undefined);
      setEditor(detail);
      createKey.current='';
    } catch(error) {
      setOpenError(errorMessage(ar,error));
    } finally {
      setOpening('');
    }
  }

  async function runAction(item:BlogRow,action:BlogAction,reason?:string){
    const {id,version}=item;
    if(active.current.has(id))return;
    active.current.add(id);
    setPending(current=>({...current,[id]:action}));
    setOpenError('');
    setNotice('');
    try{
      const updated=await bookingFetch<BlogDetail>('staff/insights/action',{id,version,action,reason},identity.csrfToken);
      setResult(current=>current&&({...current,items:current.items.map(row=>
        row.id===id&&row.version===version?updated:row)}));
      setNotice((ar?'تم تحديث المقال':'Article updated')+' · '+updated.title+' · '+labels[updated.status]);
      selection.deselect(id);
    }catch(error){
      if(error instanceof BookingError&&error.status===409&&error.code!=='SLUG_TAKEN'){
        setOpenError(ar?'تغيّرت النسخة. راجع الحالة الجديدة قبل إعادة المحاولة.':'The article changed. Check the latest version before trying again.');
        selection.deselect(id);
      }else if(!(error instanceof BookingError)||error.status>=500){
        setOpenError(ar?'تعذّر تأكيد النتيجة. راجع حالة المقال قبل المحاولة مجددًا.':'Could not confirm the result. Check the article status before trying again.');
      }else setOpenError(errorMessage(ar,error));
    }finally{
      active.current.delete(id);
      setPending(current=>{const next={...current};delete next[id];return next;});
      // Refresh counts, filtered pages and any other article replaced as featured.
      setQuery(current=>({...current}));
    }
  }

  function close() {
    if(editor)selection.toggle([editor],false);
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
        <SolarIcon name={statusIcons[status as BlogStatus|'']}/>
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
      <AppSelect locale={locale} label={ar?'لغة المقال':'Article language'} value={query.locale} onChange={locale=>filter({locale})}
        options={[{value:'',label:ar?'كل اللغات':'All languages'},...languages]}/>
      {reviewer&&<label className="bw-check"><input type="checkbox" checked={query.mine} onChange={e=>filter({mine:e.target.checked})}/>{ar?'مقالاتي فقط':'My articles'}</label>}
      <IconButton name="refresh-linear" label={ar?'تحديث':'Refresh'} className={'button button-secondary '+(loading?'is-spinning':'')} disabled={loading} aria-busy={loading} onClick={()=>filter({page:query.page})}/>
    </form>

    {failed&&<p role="alert" className="bw-alert">{failed} {result&&(ar?'المعروض هو آخر نتائج محفوظة.':'Showing the last available results.')}</p>}
    {!editor&&!creating&&openAlert}
    {notice&&<p className="bw-notice" role="status" dir="auto">{notice}</p>}
    <div role="status" className="sr-only">{loading||opening?(ar?'جارٍ التحميل':'Loading'):''}</div>
    {removable&&result&&<SelectionBar locale={locale} kind="insights" selection={selection} csrf={identity.csrfToken}
      total={result.total} disabled={loading||disabled||!!failed||Object.keys(pending).length>0} refresh={()=>filter({page:1})}
      page={result.items.map(({id,version,live})=>({id,version,affected:live}))}/>}
    <div aria-busy={loading||!!opening}>
      {!result&&loading&&<SkeletonList rows={4}/>}
      {result&&(!result.items.length?<EmptyState icon="document-text-linear"
        title={ar?'لا توجد مقالات هنا':'No articles here'}
        description={ar?'غيّر الفلاتر أو ابدأ مسودة جديدة.':'Adjust your filters or start a new draft.'}/>:
        <ul className="bw-list">
          {result.items.map(item=><li key={item.id} data-selected={selection.rows.has(item.id)||undefined}>
            {removable&&<label className="staff-tick"><input type="checkbox" aria-label={(ar?'تحديد ':'Select ')+(item.title||item.id)}
              disabled={disabled||loading||!!pending[item.id]} checked={selection.rows.has(item.id)}
              onChange={e=>selection.toggle([{id:item.id,version:item.version,affected:item.live}],e.target.checked)}/></label>}
            <button type="button" className="bw-row" disabled={disabled||!!pending[item.id]} aria-busy={opening===item.id}
              onClick={e=>{trigger.current=e.currentTarget;void open(item.id);}}>
              <span className="bw-thumb">{item.coverId
                ?<Image unoptimized src={staffImage(item.coverId)} alt="" width={112} height={72}/>
                :<SolarIcon name="document-text-linear"/>}</span>
              <span className="bw-headline">
                <strong dir="auto">{item.title||(ar?'مسودة بلا عنوان':'Untitled draft')}</strong>
                <small><bdi>{item.authorName}</bdi> · {item.locale==='ar'?'العربية':'English'}</small>
              </span>
              <span className="bw-state" data-status={item.status}>
                <SolarIcon name={statusIcons[item.status]}/>
                {item.featured&&<><SolarIcon name="star-linear"/><span className="sr-only">{ar?'مثبت':'Featured'}</span></>}
                {item.status==='DRAFT'?(ar?'مسودة':'Draft'):labels[item.status]}
                {item.live&&item.status!=='PUBLISHED'&&(ar?' · نسخة منشورة':' · Live version')}
              </span>
              <time dateTime={item.updatedAt}>{appointmentDate(item.updatedAt,locale,'Africa/Cairo')}</time>
              <SolarIcon name={opening===item.id?'refresh-linear':'alt-arrow-right-linear'} className={opening===item.id?'is-spinning':'directional-icon'}/>
            </button>
            <ArticleMenu item={item} locale={locale} identity={identity}
              busy={pending[item.id]} disabled={disabled||loading||!!failed}
              run={(action,reason)=>void runAction(item,action,reason)}
              open={(button,preview)=>{trigger.current=button;void open(item.id,undefined,undefined,preview);}}/>
          </li>)}
        </ul>)}
      {result&&result.total>0&&<div className="staff-pagination">
        <IconButton label={ar?'السابق':'Previous'} name="alt-arrow-left-linear" className="button button-secondary directional-control" disabled={loading||query.page===1} onClick={()=>filter({page:query.page-1})}/>
        <bdi>{query.page} / {Math.ceil(result.total/20)} · {result.total} {ar?'نتيجة':'results'}</bdi>
        <IconButton label={ar?'التالي':'Next'} name="alt-arrow-right-linear" className="button button-secondary directional-control" disabled={loading||query.page*20>=result.total} onClick={()=>filter({page:query.page+1})}/>
      </div>}
    </div>

    <Dialog open={!!creating} onOpenChange={value=>{if(!value&&!opening)close();}}>
      <DialogContent locale={locale} title={ar?'مقال جديد':'New article'} className="bw bw-small">
        <form className="bw-stack" onSubmit={event=>{event.preventDefault();void open('',creating);}}>
          <label>{ar?'لغة المقال':'Article language'}
            <AppSelect locale={locale} label={ar?'لغة المقال':'Article language'} disabled={!!opening} value={creating}
              onChange={value=>{createKey.current='';setCreating(value as Locale);}} options={languages}/>
          </label>
          {openAlert}
          <button type="submit" className="button button-primary" aria-busy={!!opening} disabled={!!opening}>
            {opening?(ar?'جارٍ الإنشاء':'Creating…'):(ar?'إنشاء مسودة':'Create draft')}
          </button>
        </form>
      </DialogContent>
    </Dialog>
    {editor&&<ArticleEditor key={editor.id+':'+editor.version} initial={editor} initialPreview={preview} locale={locale} identity={identity} close={close}
      opening={!!opening} openError={openError} open={open}/>}
  </div>;
}

function ArticleMenu({item,locale,identity,disabled,busy,open,run}:{
  item:BlogRow;locale:Locale;identity:StaffIdentity;disabled:boolean;busy?:BlogAction;
  open:(button:HTMLButtonElement|null,preview:boolean)=>void;
  run:(action:BlogAction,reason?:string)=>void;
}){
  const [visible,setVisible]=useState(false);
  const [choice,setChoice]=useState<{action:BlogAction;version:number}>();
  const confirm=choice?.version===item.version?choice.action:undefined;
  const button=useRef<HTMLButtonElement>(null);
  const back=useRef<HTMLButtonElement>(null);
  const ar=locale==='ar',labels=actionLabels(ar);
  const title=ar?'إجراءات المقال':'Article actions';
  const required=confirm==='REQUEST_CHANGES';
  function show(value:boolean){
    if(value&&busy)return;
    setVisible(value);
    setChoice(undefined);
  }
  function execute(action:BlogAction,reason?:string){
    show(false);
    run(action,reason);
  }
  useEffect(()=>{if(confirm)back.current?.focus();},[confirm]);
  return <Popover open={visible} onOpenChange={show}>
    <PopoverTrigger asChild>
      <button ref={button} type="button" className={busy?'bw-more is-spinning':'bw-more'} aria-label={title} title={busy?labels[busy]:title}
        disabled={disabled} aria-disabled={!!busy} aria-busy={!!busy}>
        <SolarIcon name={busy?'refresh-linear':'menu-dots-vertical-linear'} />
      </button>
    </PopoverTrigger>
    <PopoverContent locale={locale} className="article-menu" aria-label={title} align="end">
      {confirm?<form className="article-confirm" onSubmit={event=>{
        event.preventDefault();
        const reason=String(new FormData(event.currentTarget).get('reason')||'').trim();
        if((required||reason)&&reason.length<3)return;
        execute(confirm,reason||undefined);
      }}>
        <strong dir="auto">{item.title||(ar?'مسودة بلا عنوان':'Untitled draft')}</strong>
        <small>{item.locale==='ar'?'العربية':'English'}</small>
        {confirm==='PUBLISH'&&<p>{item.live?(ar?'ستحل هذه النسخة محل النسخة المنشورة.':'This replaces the live version.'):(ar?'سيظهر المقال للزوار.':'Visitors will see this article.')}</p>}
        {item.live&&(confirm==='ARCHIVE'||confirm==='UNPUBLISH')&&<p>{ar?'سيختفي المقال من الموقع.':'This article will leave the site.'}</p>}
        {(required||confirm==='ARCHIVE')&&<label>{required?(ar?'التعديلات المطلوبة':'Changes requested'):(ar?'سبب الحذف (اختياري)':'Reason for removal (optional)')}
          <textarea name="reason" required={required} maxLength={500} onChange={e=>validateReason(e.currentTarget,ar,required)}/>
        </label>}
        <div>
          <button type="submit" className="button button-primary" data-action={confirm} disabled={disabled||!!busy}>
            <SolarIcon name={actionIcons[confirm]}/>{labels[confirm]}
          </button>
          <button ref={back} type="button" className="button button-secondary" onClick={()=>show(false)}>{ar?'تراجع':'Cancel'}</button>
        </div>
      </form>:<>
        {item.status!=='ARCHIVED'&&<button type="button" onClick={()=>{show(false);open(button.current,false);}}>
          <SolarIcon name="pen-linear"/>{ar?'تحرير المقال':'Edit article'}
        </button>}
        <button type="button" onClick={()=>{show(false);open(button.current,true);}}>
          <SolarIcon name="eye-linear"/>{ar?'معاينة':'Preview'}
        </button>
        {articleActions(item,identity.staff.role).map(action=>
          <button key={action} type="button" data-action={action} disabled={disabled||!!busy}
            onClick={()=>needsConfirmation(action)?setChoice({action,version:item.version}):execute(action)}>
            <SolarIcon name={actionIcons[action]}/>{labels[action]}
          </button>)}
      </>}
    </PopoverContent>
  </Popover>;
}
