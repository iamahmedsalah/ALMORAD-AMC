import {expect,test,type Page} from '@playwright/test';
import type {BlogDetail,BlogStatus} from '../../packages/shared/src/blog';
import type {StaffRole} from '../../packages/shared/src/index';
import {mockOperations} from './fixtures/operations';

async function articles(page:Page,role:StaffRole,status:BlogStatus) {
  await mockOperations(page,role);
  const title='Fixture article';
  const article:BlogDetail={
    id:'00000000-0000-4000-8000-000000000021',
    postId:'00000000-0000-4000-8000-000000000022',
    locale:role==='RECEPTIONIST'?'ar':'en',title,slug:'fixture-article',
    coverId:'',authorName:'UI fixture',status,version:1,featured:false,live:false,
    updatedAt:new Date().toISOString(),otherId:null,note:'',history:[],
    draft:{
      title,slug:'fixture-article',summary:'Fixture summary',pillar:'marketing',coverId:'',
      coverAlt:'',byline:'',seoTitle:'',seoDescription:'',serviceSlugs:[],
      content:{type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'Fixture paragraph'}]}]}
    }
  };
  const transitions:Record<string,BlogStatus>={
    SUBMIT:'REVIEW',APPROVE:'READY',REQUEST_CHANGES:'CHANGES',
    PUBLISH:'PUBLISHED',ARCHIVE:'ARCHIVED',RESTORE:'DRAFT'
  };
  await page.route('**/api/staff/insights**',async route=>{
    const req=route.request();
    const path=new URL(req.url()).pathname.split('/').pop();
    if(path==='insights')return route.fulfill({json:{items:[article],total:1,counts:{[article.status]:1}}});
    if(path==='detail')return route.fulfill({json:article});
    const data=req.postDataJSON();
    expect(req.headers()['x-csrf-token']).toBe('ui-fixture-csrf');
    if(path==='create') {
      expect(data.locale).toBe('en');
      expect(data.idempotencyKey).toMatch(/^[a-f0-9-]{36}$/i);
      article.draft.title=article.draft.summary=article.draft.slug=article.draft.pillar='';
      article.draft.content={type:'doc',content:[{type:'paragraph'}]};
      return route.fulfill({json:article});
    }
    expect(data.id).toBe(article.id);
    expect(data.version).toBe(article.version);
    article.version++;
    if(path==='save') {
      if(role==='RECEPTIONIST') {
        article.draft.title='تعديل أحدث';
        return route.fulfill({status:409,json:{code:'VERSION_CONFLICT'}});
      }
      article.draft=data.draft;
      article.title=article.draft.title;
      article.status='DRAFT';
    } else {
      expect(path).toBe('action');
      if(data.action==='ARCHIVE')expect(data.reason).toBe('Fixture removal');
      if(data.action==='PIN')article.featured=true;
      article.status=transitions[data.action]??article.status;
      article.live=article.status==='PUBLISHED';
    }
    await route.fulfill({json:article});
  });
  await page.goto('/'+article.locale+'/staff/insights');
  return article;
}

test('staff articles · admin drafts, previews, reviews, publishes, features and restores',async({page})=>{
  const article=await articles(page,'ADMIN','DRAFT');
  const button=(name:string)=>page.getByRole('button',{name,exact:true});
  await button('New article').click();
  await button('Create draft').click();
  await page.getByLabel('Article title').fill('A test article');
  await page.getByLabel('Summary',{exact:true}).fill('A short summary');
  await page.getByRole('combobox',{name:'Category',exact:true}).click();
  await page.getByRole('option',{name:'Media Production',exact:true}).click({timeout:8000});
  await page.locator('summary').filter({hasText:'Related services'}).click();
  await page.getByRole('checkbox',{name:'Tailored Package'}).check();
  await page.getByRole('textbox',{name:'Article body'}).fill('Review this paragraph');
  await expect.poll(()=>JSON.stringify(article.draft.content),{timeout:10000}).toContain('Review this paragraph');
  expect(article.draft.slug).toBe('a-test-article');
  expect(article.draft.pillar).toBe('media-production');
  expect(article.draft.serviceSlugs).toEqual(['tailored-package']);
  await button('Preview').click();
  await expect(page.getByRole('article')).toContainText('Review this paragraph');
  await button('Edit article').click();
  await button('Submit for review').click();
  await button('Approve').click();
  await button('Publish article').click();
  await page.getByRole('dialog',{name:'Publish article'}).getByRole('button',{name:'Publish article'}).click();
  await button('Feature on homepage').click();
  await expect(button('Remove from featured')).toBeVisible();
  await button('Move to trash').click();
  await page.getByLabel('Reason for removal').fill('Fixture removal');
  await page.getByRole('dialog',{name:'Move to trash'}).getByRole('button',{name:'Move to trash'}).click();
  await button('Restore as draft').click();
  await expect(button('Submit for review')).toBeVisible();
});

test('staff articles · manager reviews without publish and delete controls',async({page})=>{
  await articles(page,'MANAGER','REVIEW');
  await page.getByRole('button',{name:/Fixture article/}).click();
  await expect(page.getByRole('button',{name:'Request changes'})).toBeVisible();
  await page.getByRole('button',{name:'Approve'}).click();
  await expect(page.getByRole('dialog').getByText('Ready to publish')).toBeVisible();
  await expect(page.getByRole('button',{name:/Publish article|Move to trash/})).toHaveCount(0);
  await expect(page.getByLabel('Public author name')).toHaveCount(0);
});

test('staff articles · RTL mobile writer keeps local changes until choosing to reload',async({page})=>{
  await page.setViewportSize({width:375,height:812});
  await articles(page,'RECEPTIONIST','DRAFT');
  await page.getByRole('button',{name:/Fixture article/}).click();
  const editor=page.getByRole('dialog',{name:'تحرير المقال'});
  await expect(editor).toHaveAttribute('dir','rtl');
  await expect(editor.getByRole('button',{name:'إرسال للمراجعة'})).toBeVisible();
  await expect(editor.getByRole('button',{name:/اعتماد للنشر|نشر المقال|نقل للمحذوفات/})).toHaveCount(0);
  const title=editor.getByLabel('عنوان المقال');
  await title.fill('مسودتي');
  await editor.getByRole('button',{name:'حفظ',exact:true}).click();
  await expect(editor.getByRole('alert')).toContainText('تغيّرت هذه النسخة');
  await expect(title).toHaveValue('مسودتي');
  page.once('dialog',dialog=>dialog.accept());
  await editor.getByRole('button',{name:'تحميل أحدث نسخة'}).click();
  await expect(title).toHaveValue('تعديل أحدث');
  await expect(editor.getByRole('alert')).toHaveCount(0);
});

test('article row menu follows review permissions and keeps the language filter accessible',async({page})=>{
  await articles(page,'MANAGER','REVIEW');
  const language=page.getByRole('combobox',{name:'Article language'});
  await language.click();
  await page.getByRole('option',{name:'English'}).click();
  await expect(language).toContainText('English');
  await page.getByRole('button',{name:'Article actions'}).click();
  const menu=page.locator('.article-menu');
  await expect(menu.getByText('Publish article')).toHaveCount(0);
  await expect(menu.getByText('Move to trash')).toHaveCount(0);
  await menu.getByText('Approve').click();
  await page.getByRole('dialog',{name:'Approve',exact:true}).getByRole('button',{name:'Approve'}).click();
  await expect(page.getByText('Ready to publish',{exact:true}).last()).toBeVisible();
});

test('article selection counts live versions and does not require a reason',async({page})=>{
  const article=await articles(page,'ADMIN','PUBLISHED');
  article.live=true;
  await page.route('**/api/staff/insights/bulk-delete',async route=>{
    expect(route.request().postDataJSON()).toEqual({items:[{id:article.id,version:1,idempotencyKey:expect.any(String)}]});
    await route.fulfill({json:{removed:[article.id],failed:[]}});
  });
  await page.getByLabel('Select page').check();
  await page.getByRole('button',{name:'Move to trash'}).click();
  await page.getByRole('button',{name:'Confirm removal (1)'}).click();
  await expect(page.locator('.staff-selection')).toContainText('Removed 1 / 1');
});
