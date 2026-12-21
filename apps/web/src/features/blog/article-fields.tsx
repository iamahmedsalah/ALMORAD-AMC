import {AppSelect} from '@/components/ui/app-select';
import Image from 'next/image';
import {articleCategories,articleServices,type Locale} from '@amc/shared';
import type {BlogDraft} from '@amc/shared/blog';
import {RichText} from './rich-text';
import {staffImage} from './labels';

interface Props {
  locale:Locale;
  language:Locale;
  draft:BlogDraft;
  change:(patch:Partial<BlogDraft>)=>void;
  upload:(file:File)=>Promise<{id:string;url:string}|undefined>;
  working:boolean;
  canChooseAuthor:boolean;
}

function slugFor(title:string) {
  return title.trim().toLowerCase().normalize('NFC')
    .replace(/[\u064b-\u065f\u0670]/g,'').replace(/[^\p{L}\p{N}]+/gu,'-')
    .slice(0,120).replace(/^-|-$/g,'');
}

export function ArticleFields({locale,language,draft,change,upload,working,canChooseAuthor}:Props) {
  const ar=locale==='ar';
  const dir=language==='ar'?'rtl':'ltr';
  return <div className="bw-fields">
    <div className="bw-stack">
      <label>{ar?'عنوان المقال':'Article title'}
        <input type="text" className="bw-title" maxLength={180} dir={dir} lang={language} value={draft.title}
          onChange={e=>change({title:e.target.value,...(!draft.slug||draft.slug===slugFor(draft.title)?{slug:slugFor(e.target.value)}:{})})}/>
      </label>
      <label>{ar?'ملخص':'Summary'}
        <textarea maxLength={500} rows={3} dir={dir} lang={language} value={draft.summary} onChange={e=>change({summary:e.target.value})}/>
      </label>
      <div className="bw-stack">
        <span>{ar?'نص المقال':'Article body'}</span>
        <RichText locale={locale} language={language} content={draft.content} change={content=>change({content})}
          upload={async file=>(await upload(file))?.url} working={working}/>
      </div>
    </div>

    <div className="bw-stack">
      <label>{ar?'التصنيف':'Category'}
        <AppSelect locale={locale} label={ar?'التصنيف':'Category'} value={draft.pillar} onChange={pillar=>change({pillar})}
          options={[{value:'',label:ar?'اختر التصنيف':'Choose category'},...articleCategories.map(pillar=>({value:pillar.id,label:pillar[locale]}))]}/>
      </label>
      <label>{ar?'رابط المقال':'URL slug'}
        <input type="text" dir="ltr" maxLength={120} value={draft.slug} onChange={e=>change({slug:e.target.value})}/>
      </label>
      {canChooseAuthor&&<label>{ar?'اسم الكاتب المعلن':'Public author name'}
        <input type="text" dir="auto" maxLength={100} placeholder="ALMORAD AMC" value={draft.byline} onChange={e=>change({byline:e.target.value})}/>
      </label>}
      <div className="bw-stack">
        <label>{ar?'صورة الغلاف':'Cover image'}
          <small>JPEG, PNG, WebP · 2 MB</small>
          <input type="file" accept="image/jpeg,image/png,image/webp" disabled={working} onChange={async event=>{
            const file=event.target.files?.[0];
            event.target.value='';
            if(!file)return;
            const image=await upload(file);
            if(image)change({coverId:image.id,coverAlt:''});
          }}/>
        </label>
        {draft.coverId&&<>
          <Image className="bw-cover" unoptimized width={480} height={270} alt={draft.coverAlt} src={staffImage(draft.coverId)}/>
          <label>{ar?'وصف الغلاف':'Cover description'}
            <input type="text" dir={dir} lang={language} maxLength={200} value={draft.coverAlt} onChange={e=>change({coverAlt:e.target.value})}/>
          </label>
          <button type="button" className="bw-link" onClick={()=>change({coverId:'',coverAlt:''})}>{ar?'إزالة الغلاف':'Remove cover'}</button>
        </>}
      </div>
      <details>
        <summary>{ar?'الظهور في البحث':'Search preview'}</summary>
        <div className="bw-stack">
          <label>{ar?'عنوان البحث':'SEO title'}
            <input dir={dir} lang={language} maxLength={100} placeholder={draft.title} value={draft.seoTitle} onChange={e=>change({seoTitle:e.target.value})}/>
          </label>
          <label>{ar?'وصف البحث':'SEO description'}
            <textarea dir={dir} lang={language} rows={4} maxLength={300} placeholder={draft.summary} value={draft.seoDescription} onChange={e=>change({seoDescription:e.target.value})}/>
          </label>
          <div dir={dir} lang={language} className="bw-snippet">
            <small dir="ltr">/{language}/insights/{draft.slug}</small>
            <strong>{draft.seoTitle||draft.title}</strong>
            <span>{draft.seoDescription||draft.summary}</span>
          </div>
        </div>
      </details>
      <details>
        <summary>{ar?'الخدمات المرتبطة':'Related services'} ({draft.serviceSlugs.length})</summary>
        {articleServices.map(service=><label key={service.slug} className="bw-check">
          <input type="checkbox" checked={draft.serviceSlugs.includes(service.slug)}
            onChange={e=>change({serviceSlugs:e.target.checked?[...draft.serviceSlugs,service.slug]:draft.serviceSlugs.filter(s=>s!==service.slug)})}/>
          {service[locale]}
        </label>)}
      </details>
    </div>
  </div>;
}
