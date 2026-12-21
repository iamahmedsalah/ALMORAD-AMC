'use client';
import {useEffect,useState} from 'react';
import type {Locale} from '@amc/shared';
import {Dialog,DialogContent} from '@/components/ui/dialog';
import {AppSelect} from '@/components/ui/app-select';
import {Switch} from '@/components/ui/switch';
import {SolarIcon} from '@/components/ui/solar-icon';
import {StaffDeleteControl} from './staff-delete-control';

type Account={id:string;email:string;firstName?:string;lastName?:string;role:'RECEPTIONIST'|'MANAGER'|'ADMIN';active:boolean;createdAt:string};
const copy={
  en:{title:'Manage staff access',email:'Email address',role:'Role',password:'Temporary password · at least 12 characters',newPassword:'New password (optional)',create:'Create account',save:'Save changes',remove:'Remove access',active:'Active',inactive:'Inactive',manager:'Manager',team:'Team',admin:'Admin',loading:'Loading staff accounts…',empty:'No staff accounts yet.',saved:'Staff access updated.',failed:'Could not update staff access. Check the details and try again.',notice:'Share new credentials privately. Removing access keeps the audit record.'},
  ar:{title:'إدارة صلاحيات الفريق',email:'البريد الإلكتروني',role:'الدور',password:'كلمة مرور مؤقتة · ١٢ حرفًا على الأقل',newPassword:'كلمة مرور جديدة (اختياري)',create:'إنشاء حساب',save:'حفظ التغييرات',remove:'إلغاء الوصول',active:'نشط',inactive:'غير نشط',manager:'المدير',team:'الفريق',admin:'المسؤول',loading:'جارٍ تحميل حسابات الفريق…',empty:'لا توجد حسابات للفريق بعد.',saved:'تم تحديث صلاحيات الفريق.',failed:'تعذّر تحديث صلاحيات الفريق. تحقق من البيانات وحاول مجددًا.',notice:'شارك بيانات الدخول الجديدة بشكل خاص. إلغاء الوصول يحتفظ بسجل التدقيق.'}
} as const;
export function StaffAccountsPanel({locale,csrfToken}:{locale:Locale;csrfToken:string}){
  const c=copy[locale];const [accounts,setAccounts]=useState<Account[]>([]);const [loading,setLoading]=useState(true);const [busy,setBusy]=useState(false);const [message,setMessage]=useState('');const [error,setError]=useState('');
  async function refresh(){const response=await fetch('/api/staff/accounts',{cache:'no-store'});if(!response.ok)throw new Error();setAccounts(await response.json());}
  useEffect(()=>{let active=true;void fetch('/api/staff/accounts',{cache:'no-store'}).then(async response=>{if(!response.ok)throw new Error();const rows:Account[]=await response.json();if(active)setAccounts(rows);}).catch(()=>{if(active)setError(c.failed);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[c.failed]);
  const ar=locale==='ar';
  const [review,setReview]=useState<string[]>([]);
  const [editing,setEditing]=useState<string>();
  const [creating,setCreating]=useState(false);
  const roles=[{value:'RECEPTIONIST',label:c.team},{value:'MANAGER',label:c.manager},{value:'ADMIN',label:c.admin}];

  async function change(endpoint:'create'|'update'|'deactivate'|'delete',body:unknown,onSuccess?:()=>void){
    if(busy)return;
    setBusy(true);setError('');setMessage('');
    try{
      const response=await fetch('/api/staff/accounts/'+endpoint,{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrfToken},body:JSON.stringify(body),cache:'no-store'});
      if(endpoint==='create'&&response.status===409){
        const issue=await response.json();
        if(issue.code==='STAFF_EMAIL_REVIEW_REQUIRED'&&Array.isArray(issue.similarEmails)){
          setReview(issue.similarEmails);
        }else setError(ar?'هذا البريد مسجل بالفعل.':'This staff email already exists.');
        return;
      }
      if(!response.ok)throw new Error();
      onSuccess?.();
      await refresh();
      setMessage(c.saved);
    }catch{setError(c.failed);}
    finally{setBusy(false);}
  }

  function fields(account?:Account){
    return <>
      <label>{ar?'الاسم الأول':'First name'}<input name="firstName" maxLength={80} defaultValue={account?.firstName||''}/></label>
      <label>{ar?'اسم العائلة':'Last name'}<input name="lastName" maxLength={80} defaultValue={account?.lastName||''}/></label>
      {!account&&<label>{c.email}<input type="email" name="email" autoComplete="off" dir="ltr" required maxLength={254}/></label>}
      <label>{c.role}<AppSelect label={c.role} locale={locale} name="role" defaultValue={account?.role??'RECEPTIONIST'} options={roles}/></label>
      <label>{account?c.newPassword:c.password}<input type="password" name="password" autoComplete="new-password" dir="ltr" required={!account} minLength={12} maxLength={128}/></label>
      {account&&<label className="booking-check"><Switch name="active" defaultChecked={account.active}/><span>{c.active}</span></label>}
    </>;
  }

  return <section className="staff-panel staff-accounts">
    <div className="team-heading">
      <h2 className="dash-card-heading"><SolarIcon name="users-group-rounded-linear"/>{c.title}</h2>
      {accounts.length>0&&<button className="button button-secondary" type="button" disabled={busy} aria-expanded={creating} onClick={()=>setCreating(!creating)}>
        <SolarIcon name={creating?'close-linear':'add-circle-linear'}/>{creating?(ar?'إغلاق':'Close'):(ar?'إضافة موظف':'Add staff')}
      </button>}
    </div>
    <p className="staff-note">{c.notice}</p>
    {error&&<p role="alert" className="staff-alert">{error}</p>}
    {message&&<p role="status">{message}</p>}
    {loading?<p role="status">{c.loading}</p>:<>
      {(creating||!accounts.length)&&<form className="staff-form staff-accounts-create" id="staff-create" onSubmit={event=>{
        event.preventDefault();
        const form=event.currentTarget;
        const data=new FormData(form);
        const confirmed=review.length>0;
        setReview([]);
        void change('create',{...Object.fromEntries(data),...(confirmed?{confirmSimilarEmail:true}:{})},()=>{form.reset();setCreating(false);});
      }}>
        {fields()}
        <button className="button button-primary" type="submit" disabled={busy}><SolarIcon name="add-circle-linear"/>{c.create}</button>
      </form>}
      <div className="staff-account-list">{accounts.map(account=>{
        const open=editing===account.id;
        const fullName=[account.firstName,account.lastName].filter(Boolean).join(' ');
        return <div className="staff-account-row" key={account.id}>
          <div className="staff-account-row-head">
            <div>{fullName&&<strong dir="auto">{fullName}</strong>}<bdi dir="ltr">{account.email}</bdi></div>
            <div className="staff-account-badges">
              <span className="staff-account-role-pill" data-role={account.role}>{roles.find(option=>option.value===account.role)?.label}</span>
              <span className="staff-account-status-pill" data-active={account.active}>{account.active?c.active:c.inactive}</span>
            </div>
            <div className="settings-actions">
              <button className="button button-secondary" aria-expanded={open} disabled={busy} type="button" onClick={()=>setEditing(open?undefined:account.id)}>
                <SolarIcon name={open?'close-linear':'pen-linear'}/>{open?(ar?'تراجع':'Cancel'):(ar?'تعديل':'Edit')}
              </button>
              <StaffDeleteControl id={account.id} email={account.email} locale={locale} busy={busy} onDelete={(body,done)=>change('delete',body,done)}/>
            </div>
          </div>
          {open&&<form className="staff-form team-edit" onSubmit={event=>{
            event.preventDefault();
            const data=new FormData(event.currentTarget);
            const password=String(data.get('password')||'');
            void change('update',{id:account.id,firstName:data.get('firstName'),lastName:data.get('lastName'),role:data.get('role'),active:data.has('active'),...(password?{password}:{})},()=>setEditing(undefined));
          }}>
            {fields(account)}
            <div className="settings-actions">
              <button className="button button-primary" type="submit" disabled={busy}><SolarIcon name="check-circle-linear"/>{c.save}</button>
              <button className="button button-secondary" type="button" disabled={busy||!account.active} onClick={()=>void change('deactivate',{id:account.id},()=>setEditing(undefined))}><SolarIcon name="lock-keyhole-linear"/>{c.remove}</button>
            </div>
          </form>}
        </div>;
      })}</div>
    </>}
    <Dialog open={review.length>0} onOpenChange={open=>{if(!open)setReview([]);}}>
      <DialogContent locale={locale} title={ar?'راجع البريد الإلكتروني':'Review email address'}>
        <p>{ar?'فيه بريد مشابه مسجّل بالفعل. هل ده حساب لشخص مختلف؟':'A similar address already exists. Is this a different person?'}</p>
        {review.map(email=><p dir="ltr" key={email}>{email}</p>)}
        <div className="settings-actions">
          <button type="button" className="button button-secondary" onClick={()=>setReview([])}>{ar?'تراجع':'Cancel'}</button>
          <button type="submit" form="staff-create" className="button button-primary"><SolarIcon name="add-circle-linear"/>{c.create}</button>
        </div>
      </DialogContent>
    </Dialog>
  </section>;
}
