import 'reflect-metadata';
import {randomUUID} from 'node:crypto';
import {describe,expect,it} from 'vitest';
import sharp from 'sharp';
import {BadRequestException} from '@nestjs/common';
import {prepareImage} from './blog-media.service.js';
import {publicQuery,emptyDraft,inspectArticle,parse,saveInput} from './validation.js';

const save=(block:unknown)=>parse(saveInput,{id:randomUUID(),version:1,draft:{
  ...emptyDraft(),content:{type:'doc',content:[block]}
}});
const paragraph=(href:string)=>({type:'paragraph',content:[{
  type:'text',text:'Example',marks:[{type:'link',attrs:{href,style:'color:red'}}]
}]});

describe('article validation',()=>{
  it.each(['branding','tailored-package','social-media-management','personal-branding','media-production','ecommerce-consulting','marketing-consulting'])('supports %s as category and related service',pillar=>{
    expect(publicQuery.parse({locale:'ar',pillar}).pillar).toBe(pillar);
    const draft={...emptyDraft(),pillar,serviceSlugs:[pillar]};
    expect(saveInput.parse({id:randomUUID(),version:1,draft}).draft).toEqual(draft);
  });
  it('limits editor nodes, nested blocks, URLs and attributes',()=>{
    for(const href of ['javascript:alert(1)','data:text/html,abc','//example.org','/\\example.org','https://name@example.org']){
      expect(()=>save(paragraph(href))).toThrow(BadRequestException);
    }
    expect(()=>save({type:'html',html:'<script>'})).toThrow(BadRequestException);
    expect(()=>save({type:'image',attrs:{src:'https://example.org/image',alt:'example'}})).toThrow(BadRequestException);
    let node:unknown=paragraph('/ar/services');
    for(let depth=0;depth<10;depth++)node={type:'blockquote',content:[node]};
    expect(()=>save(node)).toThrow(BadRequestException);
    const result=save(paragraph('/ar/services'));
    expect(result.draft.content.content[0]?.content?.[0]?.marks?.[0]?.attrs).toEqual({href:'/ar/services'});
  });

  it('keeps the first nested illustration and its description when no cover was selected',()=>{
    const id=randomUUID();
    const image={type:'image',attrs:{src:'/media/insights/'+id,alt:'First illustration'}};
    const {draft}=save({type:'blockquote',content:[image,{...image,attrs:{src:'/media/insights/'+randomUUID(),alt:'Other'}}]});
    expect(inspectArticle(draft).inlineImage).toEqual({id,alt:'First illustration'});
    expect(inspectArticle({...draft,coverId:randomUUID()}).inlineImage).toBeUndefined();
  });

  it('rejects missing alt text at submission and collects distinct private assets',()=>{
    const id=randomUUID();
    const {draft}=save({type:'image',attrs:{src:'/media/insights/'+id,alt:' '}});
    expect(inspectArticle({...draft,coverId:id}).mediaIds).toEqual([id]);
    expect(()=>inspectArticle(draft,true)).toThrow('Missing image description');
  });

  it('decodes and recompresses genuine images and rejects mismatched types',async()=>{
    const source=await sharp({create:{width:2000,height:100,channels:3,background:'white'}}).png().toBuffer();
    const payload=';base64,'+source.toString('base64');
    const output=await prepareImage('data:image/png'+payload);
    expect(await sharp(output).metadata()).toMatchObject({format:'webp',width:1920});
    await expect(prepareImage('data:image/jpeg'+payload)).rejects.toThrow(BadRequestException);
    await expect(prepareImage('data:image/svg+xml'+payload)).rejects.toThrow(BadRequestException);
  },20000);
});
