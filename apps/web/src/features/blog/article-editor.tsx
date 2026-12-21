'use client';

import {useCallback,useEffect,useRef,useState} from 'react';
import Image from 'next/image';
import {can,type Locale} from '@amc/shared';
import {blogSaveLimit,type BlogAction,type BlogDetail,type BlogDraft} from '@amc/shared/blog';
import {Dialog,DialogContent} from '@/components/ui/dialog';
import {SolarIcon} from '@/components/ui/solar-icon';
import {appointmentDate,BookingError,bookingFetch} from '@/features/booking/helpers';
import type {StaffIdentity} from '@/features/booking/staff-shell';
import {ArticleBody} from '@/features/insights/article-body';
import {ArticleFields} from './article-fields';
import {validateReason} from '@/features/staff/selection';
import {articleActions,needsConfirmation,actionIcons,statusIcons,actionLabels,errorMessage,staffImage,statusLabels} from './labels';

interface Props {
  initial:BlogDetail;
  initialPreview:boolean;
  locale:Locale;
  identity:StaffIdentity;
  close:()=>void;
  opening:boolean;
  openError:string;
  open:(id:string,language?:Locale,postId?:string)=>Promise<void>;
}

function readImage(file:File) {
  return new Promise<string>((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(String(reader.result));
    reader.onerror=()=>reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function ArticleEditor({initial,initialPreview,locale,identity,close,opening,openError,open}:Props) {
  const ar=locale==='ar';
  const {staff:{role},csrfToken}=identity;
  const [article,setArticle]=useState(initial);
  const [draft,setDraft]=useState(initial.draft);
  const [busy,setBusy]=useState<''|'save'|BlogAction|'upload'>('');
  const [error,setError]=useState('');
  const [conflict,setConflict]=useState(false);
  const [preview,setPreview]=useState(initialPreview);
  const [confirm,setConfirm]=useState<BlogAction>();
  const pending=useRef(false);
  const archived=article.status==='ARCHIVED';
  const dirty=draft!==article.draft;
  const working=!!busy||opening;
  const acting=!!busy&&busy!=='save'&&busy!=='upload';
  const review=can(role,'blog:review');
  const publish=can(role,'blog:publish');
  const actions=actionLabels(ar);
  const statuses=statusLabels(ar);
  const discard=ar?'ستفقد تعديلاتك غير المحفوظة. هل تريد المتابعة؟':'Discard your unsaved changes?';
  const historyNames:Record<string,string>={...actions,CREATE:ar?'إنشاء مسودة':'Create draft',SAVE:ar?'حفظ التعديلات':'Save edits'};

  useEffect(()=>{
    if(!dirty&&!working)return;
    const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue=true;};
    window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[dirty,working]);

  const persist=useCallback(async (action?:BlogAction,reason?:string)=>{
    if(pending.current||conflict||opening||(!action&&!dirty)||(action&&dirty))return;
    pending.current=true;
    setBusy(action??'save');
    setError('');
    try {
      const {id,version}=article;
      const payload=action?{id,version,action,reason}:{id,version,draft};
      if(!action&&new TextEncoder().encode(JSON.stringify(payload)).length>blogSaveLimit) {
        setError(ar?'حجم المسودة يتجاوز ٢٥٦ كيلوبايت. اختصر المحتوى ثم حاول الحفظ مجددًا.':'Draft exceeds 256 KB. Shorten it and save again.');
        return;
      }
      const next=await bookingFetch<BlogDetail>(action?'staff/insights/action':'staff/insights/save',payload,csrfToken);
      setArticle(next);
      // Typing during an autosave belongs to the next version.
      setDraft(current=>current===draft?next.draft:current);
      if(action)setPreview(false);
    } catch (e) {
      if(e instanceof BookingError&&e.status===409&&e.code!=='SLUG_TAKEN')setConflict(true);
      setError(errorMessage(ar,e));
    } finally {
      pending.current=false;
      setBusy('');
    }
  },[ar,article,csrfToken,draft,dirty,conflict,opening]);

  useEffect(()=>{
    if(working||error||conflict||!dirty)return;
    const id=window.setTimeout(()=>void persist(),2000);
    return ()=>window.clearTimeout(id);
  },[working,error,conflict,dirty,persist]);

  async function upload(file:File) {
    if(pending.current||opening)return;
    if(file.size>2*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type)){
      setError(ar?'اختر صورة JPEG أو PNG أو WebP بحد أقصى ٢ ميجابايت.':'Choose a JPEG, PNG or WebP up to 2 MB.');
      return;
    }
    pending.current=true;
    setBusy('upload');
    setError('');
    try {
      const result=await bookingFetch<{id:string;url:string}>('staff/insights/upload',{id:article.id,data:await readImage(file)},csrfToken);
      return result;
    } catch(e) {
      setError(e instanceof BookingError&&e.status===503
        ?(ar?'خدمة رفع الصور غير متاحة حاليًا.':'Image storage is unavailable.')
        :errorMessage(ar,e));
    } finally {
      pending.current=false;
      setBusy('');
    }
  }

  function change(patch:Partial<BlogDraft>) {
    setDraft(current=>({...current,...patch}));
    if(!conflict)setError('');
  }

  const available=articleActions(article,role);
  const requiresReason=confirm==='REQUEST_CHANGES';
  const language=article.locale;
  const other=language==='ar'?'en':'ar';
  const direction=language==='ar'?'rtl':'ltr';
  const readOnly=archived||preview;
  const status=opening?(ar?'جارٍ التحميل':'Loading…')
    :busy==='save'?(ar?'جارٍ الحفظ':'Saving…')
    :busy==='upload'?(ar?'جارٍ الرفع':'Uploading…')
    :busy==='PUBLISH'?(ar?'جارٍ النشر':'Publishing…')
    :acting?(ar?'جارٍ التحديث':'Updating…')
    :dirty?(ar?'تعديلات غير محفوظة':'Unsaved edits')
    :(ar?'تم الحفظ':'Saved');

  return <Dialog open onOpenChange={value=>{
    if(!value&&!working&&(!dirty||window.confirm(discard)))close();
  }}>
    <DialogContent locale={locale} className="dash-side-drawer bw bw-editor"
      title={archived?(ar?'مقال محذوف':'Article in trash'):preview?(ar?'معاينة المقال':'Article preview'):(ar?'تحرير المقال':'Edit article')}>
      <div className="bw-bar">
        <span role="status" aria-live="polite" className="bw-status">
          <SolarIcon name={working?'refresh-linear':dirty?'clock-circle-linear':'check-circle-linear'} className={working?'is-spinning':''}/>
          {status}
        </span>
        {!archived&&<>
          <button className="button button-secondary" disabled={acting||opening} onClick={()=>setPreview(!preview)}>
            <SolarIcon name={preview?'pen-linear':'eye-linear'}/>{preview?(ar?'العودة للتحرير':'Edit article'):(ar?'معاينة':'Preview')}
          </button>
          <button className="button button-secondary" aria-busy={busy==='save'} disabled={working||conflict||!dirty} onClick={()=>void persist()}>
            <SolarIcon name="diskette-linear"/>{ar?'حفظ':'Save'}
          </button>
        </>}
      </div>

      {(error||openError)&&<div role="alert" className="bw-alert">
        {openError||error}
        {conflict&&<button className="button button-secondary" disabled={working} onClick={()=>{
          if(!dirty||window.confirm(discard))void open(article.id);
        }}>{ar?'تحميل أحدث نسخة':'Load latest version'}</button>}
      </div>}

      <div className="bw-scroll">
        <div className="bw-meta">
          <span>{language==='ar'?'العربية':'English'} · <bdi>{article.authorName}</bdi></span>
          {!archived&&<button type="button" className="bw-link" disabled={working||dirty||conflict}
            onClick={()=>void (article.otherId?open(article.otherId):open('',other,article.postId))}>
            <SolarIcon name="global-linear"/>
            {article.otherId?(ar?'فتح الترجمة':'Open translation'):(ar?'إضافة ترجمة':'Add translation')}
            {' · '}{other==='ar'?'العربية':'English'}
          </button>}
        </div>
        {article.live&&<p className="bw-hint">{ar?'النسخة المنشورة تظل متاحة حتى تنشر التعديلات.':'The current version stays live until edits are published.'}</p>}
        {article.note&&<p className="bw-hint" dir="auto">{article.note}</p>}
        {readOnly&&<article className="bw-preview" dir={direction} lang={language}>
          <h2>{draft.title}</h2>
          <p>{draft.byline||'ALMORAD AMC'}</p>
          {draft.coverId&&<Image unoptimized width={960} height={540} src={staffImage(draft.coverId)} alt={draft.coverAlt}/>}
          <p>{draft.summary}</p>
          <ArticleBody content={draft.content} preview/>
        </article>}
        {!archived&&<div hidden={readOnly} inert={acting||opening}>
          <ArticleFields {...{locale,draft,language,change,upload,working}} canChooseAuthor={publish} />
        </div>}
        {review&&<details className="bw-log">
          <summary>{ar?'سجل التعديلات':'Activity history'}</summary>
          <ol>{article.history.map((event,i)=><li key={i}>
            <span>{historyNames[event.action]||event.action} · <bdi>{event.actor}</bdi></span>
            <time dateTime={event.createdAt}>{appointmentDate(event.createdAt,locale,'Africa/Cairo')}</time>
          </li>)}</ol>
        </details>}
      </div>

      <div className="bw-actions">
        <span className="bw-state" role="status" data-status={article.status}>
          <SolarIcon name={statusIcons[article.status]}/>
          {article.status==='DRAFT'?(ar?'مسودة':'Draft'):statuses[article.status]}
        </span>
        {available.map(action=><button type="button" key={action} data-action={action} aria-busy={busy===action}
          className={'button '+(['SUBMIT','APPROVE','PUBLISH','RESTORE'].includes(action)?'button-primary':'button-secondary')}
          disabled={working||dirty||conflict} onClick={()=>{
            if(needsConfirmation(action))setConfirm(action);
            else void persist(action);
          }}>
          <SolarIcon name={busy===action?'refresh-linear':actionIcons[action]} className={busy===action?'booking-spinner':''}/>
          {actions[action]}
        </button>)}
      </div>
      <Dialog open={!!confirm} onOpenChange={value=>{if(!value)setConfirm(undefined);}}>
        {confirm&&<DialogContent locale={locale} className="bw bw-small" title={actions[confirm]}>
          <form className="bw-stack" onSubmit={event=>{
            event.preventDefault();
            const reason=String(new FormData(event.currentTarget).get('reason')||'').trim();
            if((requiresReason||reason)&&reason.length<3)return;
            setConfirm(undefined);
            void persist(confirm,reason||undefined);
          }}>
            <strong dir="auto">{draft.title}</strong>
            {(requiresReason||confirm==='ARCHIVE')&&<label>
              {confirm==='ARCHIVE'?(ar?'سبب الحذف (اختياري)':'Reason for removal (optional)'):(ar?'التعديلات المطلوبة':'Changes requested')}
              <textarea name="reason" rows={3} maxLength={500} required={requiresReason} onChange={e=>validateReason(e.currentTarget,ar,requiresReason)}/>
            </label>}
            {article.live&&(confirm==='ARCHIVE'||confirm==='UNPUBLISH')&&<p>{ar?'سيتوقف ظهور هذه النسخة على الموقع.':'This version will no longer be visible on the website.'}</p>}
            <button type="submit" className="button button-primary" data-action={confirm}><SolarIcon name={actionIcons[confirm]}/>{actions[confirm]}</button>
            <button type="button" className="button button-secondary" onClick={()=>setConfirm(undefined)}>{ar?'إلغاء':'Cancel'}</button>
          </form>
        </DialogContent>}
      </Dialog>
    </DialogContent>
  </Dialog>;
}
