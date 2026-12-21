'use client';
import {useEffect,useRef,useState} from 'react';
import {batchSize,type Locale,type RemovalPage,type RemovalResult,type RemovalRow} from '@amc/shared';
import {Dialog,DialogContent} from '@/components/ui/dialog';
import {SolarIcon} from '@/components/ui/solar-icon';
import {bookingFetch} from '@/features/booking/helpers';

type Selection=Map<string,RemovalRow>;
export function useSelection(scope:string){
  const [state,setState]=useState(()=>({scope,rows:new Map<string,RemovalRow>()}));
  if(state.scope!==scope)setState({scope,rows:new Map()});
  function replace(rows:Selection){
    setState(current=>current.scope===scope?{scope,rows}:current);
  }
  function toggle(items:RemovalRow[],checked:boolean){
    const next=new Map(state.rows);
    for(const row of items){
      if(checked)next.set(row.id,row);
      else next.delete(row.id);
    }
    replace(next);
  }
  function deselect(id:string){
    setState(current=>{
      if(current.scope!==scope||!current.rows.has(id))return current;
      const rows=new Map(current.rows);
      rows.delete(id);
      return {scope,rows};
    });
  }
  return {rows:state.rows,toggle,replace,scope,deselect};
}
type Props={
  locale:Locale;kind:'appointments'|'inquiries'|'insights';csrf:string;
  selection:ReturnType<typeof useSelection>;page:RemovalRow[];total:number;
  disabled:boolean;refresh:()=>void;children?:React.ReactNode;
};
export function SelectionBar(props:Props){
  return <SelectionControls key={props.selection.scope} {...props}/>;
}
function SelectionControls({locale,kind,csrf,selection,page,total,disabled,refresh,children}:Props){
  const ar=locale==='ar';
  const {rows,toggle,replace,scope}=selection;
  const [progress,setProgress]=useState('');
  const [notice,setNotice]=useState('');
  const [confirm,setConfirm]=useState(false);
  const [retryRows,setRetryRows]=useState<Selection>();
  const retry=retryRows===rows;
  const controller=useRef<AbortController|null>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  useEffect(()=>()=>controller.current?.abort(),[]);
  const count=rows.size;
  const onPage=page.filter(row=>rows.has(row.id)).length;
  const affected=Array.from(rows.values()).filter(row=>row.affected).length;
  const busy=disabled||!!progress;
  const base='staff/'+kind;
  const trash=kind==='insights';
  const action=trash?(ar?'نقل للمحذوفات':'Move to trash'):(ar?'حذف المحدد':'Delete selected');
  const error=ar?'تعذّر إكمال الطلب. راجع النتائج وحاول مرة أخرى.':'Request interrupted. Review the results and try again.';

  async function selectAll(){
    if(controller.current||busy)return;
    const request=new AbortController();
    controller.current=request;
    setNotice('');
    setProgress(ar?'جارٍ تحديد النتائج':'Selecting results');
    const next:Selection=new Map();
    try{
      let after:string|undefined,asOf:string|undefined;
      const filters=Object.fromEntries(new URLSearchParams(scope));
      do{
        const data:RemovalPage=await bookingFetch(base+'/selection',{filters,after,asOf},csrf,request.signal);
        for(const row of data.items)next.set(row.id,row);
        after=data.after;
        asOf=data.asOf;
      }while(after&&!request.signal.aborted);
      if(!request.signal.aborted){
        replace(next);
        setRetryRows(undefined);
        if(next.size!==total)setNotice(ar?'تغيّرت النتائج. راجع العدد قبل الحذف.':'Results changed. Review the count before deleting.');
      }
    }catch{setNotice(error);}
    finally{controller.current=null;setProgress('');}
  }

  async function remove(reason:string){
    if(controller.current||busy||!count)return;
    const request=new AbortController();
    controller.current=request;
    const remaining=new Map(rows);
    const records=Array.from(rows.values());
    let interrupted=false;
    try{
      for(let start=0;start<count;start+=batchSize){
        if(request.signal.aborted)return;
        setProgress((ar?'جارٍ التنفيذ ':'Processing ')+start+' / '+count);
        const items=records.slice(start,start+batchSize).map(({id,version})=>({id,version,idempotencyKey:crypto.randomUUID()}));
        const result=await bookingFetch<RemovalResult>(base+'/bulk-delete',{items,reason:reason||undefined},csrf,request.signal);
        for(const id of result.removed)remaining.delete(id);
      }
    }catch{interrupted=true;}
    finally{
      controller.current=null;
      if(!request.signal.aborted){
        setProgress('');
        setConfirm(false);
        replace(remaining);
        setRetryRows(remaining.size?remaining:undefined);
        setNotice((ar?'تم الحذف ':'Removed ')+(count-remaining.size)+' / '+count+
          (remaining.size?(ar?' · المتبقي ':' · Remaining ')+remaining.size+(ar?'، أعد تحديد السجلات المتغيرة بعد مراجعتها.':'. Review and reselect changed records.'):'')+
          (interrupted?' '+error:''));
        refresh();
      }
    }
  }
  return <div className="staff-selection" aria-busy={!!progress}>
    <label className="staff-tick">
      <input type="checkbox" ref={el=>{if(el)el.indeterminate=onPage>0&&onPage<page.length;}}
        checked={!!page.length&&onPage===page.length} disabled={busy||!page.length}
        onChange={e=>{toggle(page,e.target.checked);setRetryRows(undefined);setNotice('');}}/>
      {ar?'تحديد الصفحة':'Select page'}
    </label>
    <span aria-live="polite">{ar?'المحدد':'Selected'} <bdi>{count}</bdi></span>
    {total>page.length&&count<total&&<button type="button" className="staff-text-action" disabled={busy} onClick={()=>void selectAll()}>
      {ar?'تحديد كل النتائج':'Select all results'} ({total})
    </button>}
    {count>0&&<>
      <button type="button" className="staff-text-action" disabled={busy} onClick={()=>{replace(new Map());setNotice('');setRetryRows(undefined);}}>{ar?'إلغاء التحديد':'Clear selection'}</button>
      <button ref={trigger} type="button" className="button button-secondary staff-danger" disabled={busy} onClick={()=>setConfirm(true)}>
        <SolarIcon name="trash-bin-trash-linear"/>{retry?(ar?'إعادة المحاولة':'Retry removal'):action}
      </button>
      {!busy&&children}
    </>}
    {(notice||progress)&&<span role="status">{progress||notice}</span>}
    <Dialog open={confirm} onOpenChange={open=>{if(!progress)setConfirm(open);}}>
      <DialogContent locale={locale} title={action+' ('+count+')'} className="staff-removal"
        onCloseAutoFocus={e=>{if(trigger.current){e.preventDefault();trigger.current.focus();}}}>
        <p>{kind==='appointments'
          ?(ar?'سيتم حذف المواعيد المحددة. عدد المواعيد النشطة التي ستُلغى وقد يُخطر عملاؤها ':'Selected appointments will be removed. Active appointments cancelled with possible client notifications ')+affected
          :trash?(ar?'تعود النسخ المستعادة كمسودات. عدد النسخ التي ستختفي من الموقع ':'Restored articles return as drafts. Live versions removed from the site ')+affected
          :(ar?'ستُزال الاستفسارات من الصندوق مع حفظ سجل التدقيق. لن تتأثر المواعيد.':'Inquiries leave the inbox. Audit history is retained and appointments are unaffected.')}</p>
        <form className="staff-form" onSubmit={e=>{e.preventDefault();void remove(String(new FormData(e.currentTarget).get('reason')||'').trim());}}>
          <label>{ar?'سبب الحذف (اختياري)':'Removal reason (optional)'}
            <textarea name="reason" maxLength={trash?500:1000} disabled={!!progress} onChange={e=>validateReason(e.currentTarget,ar)}/>
          </label>
          <div className="booking-actions">
            <button type="button" className="button button-secondary" disabled={!!progress} onClick={()=>setConfirm(false)}>{ar?'تراجع':'Cancel'}</button>
            <button className="button button-primary" data-action="ARCHIVE" disabled={busy} aria-busy={!!progress}><SolarIcon name="trash-bin-trash-linear"/>{progress||(ar?'تأكيد الحذف':'Confirm removal')+' ('+count+')'}</button>
          </div>
          {progress&&<span role="status">{progress}</span>}
        </form>
      </DialogContent>
    </Dialog>
  </div>;
}
export function validateReason(field:HTMLTextAreaElement,ar:boolean,required=false){
  const value=field.value.trim();
  field.setCustomValidity((required||value)&&value.length<3?(ar?'اكتب ٣ أحرف على الأقل':'Enter at least 3 characters'):'');
}
