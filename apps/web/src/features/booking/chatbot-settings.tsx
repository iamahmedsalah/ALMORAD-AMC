'use client';

import {useEffect,useRef,useState} from 'react';
import {useTheme} from 'next-themes';
import {chatbotSettingsResponse,type Locale} from '@amc/shared';
import {SolarIcon} from '@/components/ui/solar-icon';
import {Switch} from '@/components/ui/switch';
import {SkeletonList} from '@/components/ui/staff-primitives';
import {ChatIdentity,moraGreeting} from '@/components/MascotChat/ChatIdentity';
import '@/components/MascotChat/mascot-chat.css';
import {BookingError,bookingFetch} from './helpers';

const endpoint='staff/chatbot-settings';
type Settings={enabled:boolean;headerImage?:string};

export function ChatbotSettings({locale,csrfToken}:{locale:Locale;csrfToken:string}){
  const ar=locale==='ar';
  const {resolvedTheme}=useTheme();
  const upload=useRef<HTMLInputElement>(null);
  const [settings,setSettings]=useState<Settings>();
  const [draft,setDraft]=useState<string|null>();
  const [pending,setPending]=useState<'read'|'image'|'toggle'>();
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const [attempt,setAttempt]=useState(0);
  const saved=settings?.headerImage?'/api/'+endpoint+'/header-image?id='+settings.headerImage:undefined;
  const image=draft===undefined?saved:draft??undefined;

  useEffect(()=>{
    let active=true;
    void bookingFetch<unknown>(endpoint).then(result=>{
      if(active)setSettings(chatbotSettingsResponse.parse(result));
    }).catch(()=>{if(active)setError(ar?'تعذّر تحميل إعدادات مورا.':'Could not load Mora settings.');});
    return()=>{active=false;};
  },[attempt,ar]);

  async function choose(file:File){
    setError('');setMessage('');
    if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>2097152){
      setError(ar?'اختر صورة PNG أو JPG أو WebP بحجم لا يتجاوز ٢ ميجابايت.':'Choose a PNG, JPG or WebP file up to 2 MiB.');
      return;
    }
    setPending('read');
    try{
      const source=await new Promise<string>((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(String(reader.result));
        reader.onerror=reject;
        reader.readAsDataURL(file);
      });
      const preview=new Image();
      preview.src=source;
      await preview.decode();
      if(preview.naturalWidth*preview.naturalHeight>24000000)throw new Error();
      setDraft(source);
    }catch{
      setError(ar?'تعذّرت قراءة الصورة. اختر صورة صالحة حتى ٢٤ ميجابكسل.':'Choose a valid image up to 24 megapixels.');
    }finally{setPending(undefined);}
  }

  async function save(next?:boolean){
    if(pending)return;
    const picture=next===undefined;
    setPending(picture?'image':'toggle');setError('');setMessage('');
    try{
      const result=await bookingFetch(endpoint+(picture?'/header-image':''),picture?{image:draft,previous:settings?.headerImage??null}:{enabled:next},csrfToken);
      const updated=chatbotSettingsResponse.parse(result);
      if(!picture&&draft!==undefined&&updated.headerImage!==settings?.headerImage){
        setDraft(undefined);
        setError(ar?'اتغيرت الصورة أثناء التعديل. راجع الصورة الجديدة.':'The image changed while editing. Review the new image.');
      }
      setSettings(updated);
      if(picture)setDraft(undefined);
      setMessage(picture?(ar?'تم حفظ صورة المحادثة.':'Chat image saved.'):(ar?'تم حفظ إعداد الشات.':'Chat setting saved.'));
    }catch(reason){
      if(reason instanceof BookingError&&reason.status===409){
        setDraft(undefined);
        setAttempt(value=>value+1);
        setError(ar?'تغيّرت الصورة. راجع آخر نسخة وحاول مجددًا.':'The image changed. Review it before trying again.');
      }else setError(ar?'تعذّر الحفظ. راجع بياناتك وحاول مرة أخرى.':'Could not save. Check your changes and try again.');
    }finally{setPending(undefined);}
  }

  if(!settings)return error?<div className="staff-panel"><p role="alert">{error}</p>
    <button type="button" className="button button-secondary" onClick={()=>{setError('');setAttempt(v=>v+1);}}>
      <SolarIcon name="refresh-linear"/>{ar?'إعادة المحاولة':'Retry'}
    </button></div>:<SkeletonList rows={3}/>;

  return <section className="staff-panel mora-settings" aria-busy={!!pending}>
    <div className="mora-options">
      <h2 className="dash-card-heading"><SolarIcon name="chat-round-line-linear"/>{ar?'مورا':'Mora chatbot'}</h2>
      <label className="booking-check">
        <Switch checked={settings.enabled} disabled={!!pending} onCheckedChange={next=>void save(next)}/>
        <span>{ar?'إظهار شات مورا على الموقع':'Show Mora on the public website'}</span>
      </label>
      <p className="staff-note">{ar?'تغيير الظهور بيتحفظ فورًا. الصفحات المفتوحة بتتحدّث خلال دقيقة.':'Visibility saves immediately. Open pages update within a minute.'}</p>
      <h3>{ar?'صورة رأس المحادثة':'Chat header image'}</h3>
      <p className="staff-note">{ar?'PNG أو JPG أو WebP حتى ٢ ميجابايت. الصورة في رأس المحادثة فقط.':'Still PNG, JPG or WebP up to 2 MiB. The animated launcher stays the same.'}</p>
      <input type="file" hidden ref={upload} accept="image/png,image/jpeg,image/webp"
        onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void choose(file);}}/>
      <div className="settings-actions">
        <button type="button" disabled={!!pending} className="button button-secondary" onClick={()=>upload.current?.click()}>
          <SolarIcon name="cloud-upload-linear"/>{image?(ar?'تغيير الصورة':'Replace image'):(ar?'رفع صورة':'Upload image')}
        </button>
        {image&&<button type="button" disabled={!!pending} className="button button-secondary staff-danger"
          onClick={()=>{setDraft(settings.headerImage?null:undefined);setError('');setMessage('');}}>
          <SolarIcon name="trash-bin-trash-linear"/>{ar?'إزالة الصورة':'Remove image'}
        </button>}
      </div>
      {draft!==undefined&&<div className="settings-actions">
        <button type="button" className="button button-primary" disabled={!!pending} onClick={()=>void save()}>
          <SolarIcon name="diskette-linear"/>{ar?'حفظ الصورة':'Save image'}
        </button>
        <button type="button" className="button button-secondary" disabled={!!pending} onClick={()=>{setDraft(undefined);setError('');setMessage('');}}>
          {ar?'تراجع':'Cancel'}
        </button>
      </div>}
      {error&&<p role="alert" className="staff-alert">{error}</p>}
      {(pending||message)&&<p role="status">{pending?(pending==='read'?(ar?'جارٍ تجهيز المعاينة…':'Preparing preview…'):(ar?'جارٍ الحفظ…':'Saving…')):message}</p>}
    </div>
    <div className="mora-preview">
      <h3><SolarIcon name="eye-linear"/>{ar?'معاينة المحادثة':'Chat preview'}</h3>
      <div className="mc mora-sample" data-theme={resolvedTheme} dir={ar?'rtl':'ltr'}>
        <div className="mc-panel">
          <header className="mc-head">
            <ChatIdentity name={ar?'مورا':'Mora'} image={image} status={ar?'مساعد المراد AMC':'ALMORAD AMC assistant'}/>
            <div className="mc-grow"/><SolarIcon name="close-linear"/>
          </header>
          <div className="mc-msg bot">{moraGreeting(ar)}</div>
        </div>
      </div>
      {draft!==undefined&&<small>{ar?'المعاينة فقط. احفظ الصورة لتطبيق التغيير.':'Preview only. Save the image to apply this change.'}</small>}
    </div>
  </section>;
}
