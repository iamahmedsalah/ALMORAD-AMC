'use client';

import {useState} from 'react';
import {EditorContent,useEditor,useEditorState} from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import type {BlogDocument} from '@amc/shared/blog';
import type {Locale} from '@amc/shared';
import {SolarIcon} from '@/components/ui/solar-icon';
import {Dialog,DialogContent} from '@/components/ui/dialog';
import {staffImage} from './labels';

function safeLink(value:string) {
  if (!value || /[\s\\]/.test(value) || Array.from(value).some(c=>c.charCodeAt(0)<32)) return false;
  if (/^\/(?!\/)/.test(value)) return true;
  if (!/^https?:\/\//i.test(value)) return false;
  try {
    const url=new URL(value);
    return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password;
  } catch { return false; }
}

// Keep public paths in the document while the editor uses authenticated image reads.
const PrivateImage=Image.extend({
  parseHTML:()=>[],
  addInputRules:()=>[],
  draggable:false,
  renderHTML({node}) {
    const id=/^\/media\/insights\/([\da-f-]+)$/i.exec(node.attrs.src)?.[1];
    return ['img',{src:id?staffImage(id):undefined,alt:node.attrs.alt}];
  }
});

interface Props {
  locale:Locale;
  language:Locale;
  content:BlogDocument;
  change:(doc:BlogDocument)=>void;
  upload:(file:File)=>Promise<string|undefined>;
  working:boolean;
}

export function RichText({locale,language,content,change,upload,working}:Props) {
  const ar=locale==='ar';
  const [dialog,setDialog]=useState<'link'|'image'>();
  const editor=useEditor({
    immediatelyRender:false,
    extensions:[
      StarterKit.configure({
        heading:{levels:[2,3]}, code:false,codeBlock:false,
        link:{openOnClick:false,autolink:false,isAllowedUri:safeLink}
      }),
      PrivateImage
    ],
    editorProps:{
      attributes:{
        role:'textbox','aria-multiline':'true','aria-label':ar?'نص المقال':'Article body',
        dir:language==='ar'?'rtl':'ltr',lang:language
      }
    },
    content,
    onUpdate({editor}){
      const json=editor.getJSON();
      change({type:'doc',content:json.content??[]});
    }
  });
  const active=useEditorState({editor,selector:({editor:e})=>({
    bold:e?.isActive('bold'),italic:e?.isActive('italic'),underline:e?.isActive('underline'),
    h2:e?.isActive('heading',{level:2}),h3:e?.isActive('heading',{level:3}),
    bullets:e?.isActive('bulletList'),numbers:e?.isActive('orderedList'),
    quote:e?.isActive('blockquote'),link:e?.isActive('link')
  })});
  if(!editor)return <p role="status">{ar?'جارٍ تحميل المحرر':'Loading editor…'}</p>;

  const actions=[
    {name:'H2',label:ar?'عنوان فرعي':'Heading 2',active:active?.h2,run:()=>editor.chain().focus().toggleHeading({level:2}).run()},
    {name:'H3',label:ar?'عنوان فرعي أصغر':'Heading 3',active:active?.h3,run:()=>editor.chain().focus().toggleHeading({level:3}).run()},
    {name:<SolarIcon name="text-bold-linear"/>,label:ar?'عريض':'Bold',active:active?.bold,run:()=>editor.chain().focus().toggleBold().run()},
    {name:<SolarIcon name="text-italic-linear"/>,label:ar?'مائل':'Italic',active:active?.italic,run:()=>editor.chain().focus().toggleItalic().run()},
    {name:<SolarIcon name="text-underline-linear"/>,label:ar?'تسطير':'Underline',active:active?.underline,run:()=>editor.chain().focus().toggleUnderline().run()},
    {name:<SolarIcon name="list-linear"/>,label:ar?'قائمة نقطية':'Bulleted list',active:active?.bullets,run:()=>editor.chain().focus().toggleBulletList().run()},
    {name:<SolarIcon name="list-ordered-linear"/>,label:ar?'قائمة مرقمة':'Numbered list',active:active?.numbers,run:()=>editor.chain().focus().toggleOrderedList().run()},
    {name:'“ ”',label:ar?'اقتباس':'Quote',active:active?.quote,run:()=>editor.chain().focus().toggleBlockquote().run()},
    {name:<SolarIcon name="link-round-linear"/>,label:ar?'رابط':'Link',active:active?.link,run:()=>setDialog('link')},
    {name:<SolarIcon name="gallery-linear"/>,label:ar?'إدراج صورة':'Insert image',run:()=>setDialog('image')}
  ];
  const title=dialog==='link'?(ar?'رابط':'Link'):(ar?'إدراج صورة':'Insert image');

  return <div className="bw-rich">
    <div className="bw-tools" role="group" aria-label={ar?'تنسيق النص':'Text formatting'}>
      {actions.map(action=><button type="button" key={action.label} onMouseDown={e=>e.preventDefault()}
        title={action.label} aria-label={action.label} aria-pressed={action.active} onClick={action.run}>{action.name}</button>)}
    </div>
    <EditorContent editor={editor}/>
    <Dialog open={!!dialog} onOpenChange={value=>{if(!value&&!working)setDialog(undefined);}}>
      <DialogContent locale={locale} className="bw bw-small" title={title}>
        {dialog==='link'?<form className="bw-stack" onSubmit={event=>{
          event.preventDefault();
          const input=event.currentTarget.elements.namedItem('url') as HTMLInputElement;
          const href=input.value.trim();
          if(!safeLink(href)){
            input.setCustomValidity(ar?'أدخل رابط http أو https أو مسارًا داخل الموقع.':'Use HTTP, HTTPS or a path beginning with /.');
            input.reportValidity();
            return;
          }
          const chain=editor.chain().focus().extendMarkRange('link');
          if(editor.state.selection.empty&&!active?.link){
            chain.insertContent({type:'text',text:href,marks:[{type:'link',attrs:{href}}]}).run();
          }else chain.setLink({href}).run();
          setDialog(undefined);
        }}>
          <label>{ar?'عنوان الرابط':'Link URL'}<input name="url" dir="ltr" required placeholder="https://" maxLength={1000}
            defaultValue={editor.getAttributes('link').href??''} onChange={e=>e.target.setCustomValidity('')}/></label>
          <button type="submit" className="button button-primary">{ar?'تطبيق':'Apply'}</button>
          {active?.link&&<button type="button" className="button button-secondary" onClick={()=>{
            editor.chain().focus().extendMarkRange('link').unsetLink().run();setDialog(undefined);
          }}>{ar?'إزالة الرابط':'Remove link'}</button>}
        </form>:<form className="bw-stack" onSubmit={async event=>{
          event.preventDefault();
          if(working)return;
          const fields=new FormData(event.currentTarget);
          const image=fields.get('file');
          const alt=String(fields.get('alt')).trim();
          if(!(image instanceof File)||!alt)return;
          const src=await upload(image);
          if(src&&!editor.isDestroyed)editor.chain().focus().setImage({src,alt}).run();
          setDialog(undefined);
        }}>
          <label>{ar?'صورة بحد أقصى ٢ ميجابايت':'Image up to 2 MB'}<input type="file" required name="file" accept="image/jpeg,image/png,image/webp"/></label>
          <label>{ar?'وصف الصورة':'Image description'}<input type="text" required pattern=".*\S.*" name="alt" maxLength={200} dir="auto"/></label>
          <button type="submit" className="button button-primary" disabled={working} aria-busy={working}>
            {working?(ar?'جارٍ الحفظ':'Saving…'):title}
          </button>
        </form>}
      </DialogContent>
    </Dialog>
  </div>;
}
