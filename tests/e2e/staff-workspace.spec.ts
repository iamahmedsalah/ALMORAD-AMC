import {test,expect} from '@playwright/test';
import {mockOperations,booking,fixtureScreenshot} from './fixtures/operations';

test('all matching inquiries exclude unchecked rows, keep failed items and reset on filter changes',async({page})=>{
  await mockOperations(page);
  const rows=Array.from({length:27},(_,index)=>({
    id:booking.id.slice(0,-3)+String(index).padStart(3,'0'),name:'Contact '+index,email:'contact@example.invalid',
    message:'Browser fixture',phone:null,createdAt:booking.createdAt,updatedAt:booking.createdAt,ownerEmailStatus:'FAILED',visitorEmailStatus:'SENT'
  }));
  await page.route('**/api/staff/inquiries?*',route=>{
    const index=Number(new URL(route.request().url()).searchParams.get('page'));
    return route.fulfill({json:{items:rows.slice(index*25,index*25+25),total:rows.length,page:index}});
  });
  await page.route('**/api/staff/inquiries/selection',route=>{
    expect(route.request().postDataJSON().filters).toEqual({search:''});
    return route.fulfill({json:{items:rows.map(row=>({id:row.id,version:row.updatedAt})),asOf:booking.createdAt}});
  });
  const batches:string[][]=[];
  await page.route('**/api/staff/inquiries/bulk-delete',route=>{
    const body=route.request().postDataJSON();
    expect(body.reason).toBeUndefined();
    const ids=body.items.map((item:{id:string})=>item.id);
    batches.push(ids);
    const failed=batches.length===1?[ids[0]]:[];
    return route.fulfill({json:{removed:ids.filter((id:string)=>!failed.includes(id)),failed}});
  });
  await page.goto('/en/staff/inquiries');
  await page.getByRole('button',{name:'Select all results (27)'}).click();
  await expect(page.getByLabel('Select page')).toBeChecked();
  await page.getByRole('button',{name:'Next',exact:true}).click();
  await page.getByLabel('Select Contact 26').uncheck();
  await page.getByRole('button',{name:'Delete selected'}).click();
  const field=page.getByLabel('Removal reason (optional)');
  await expect(field).toHaveCSS('resize','none');
  await expect(field).toHaveCSS('height','120px');
  await field.fill('x');
  await page.getByRole('button',{name:'Confirm removal (26)'}).click();
  expect(batches).toHaveLength(0);
  await field.fill('');
  await page.getByRole('button',{name:'Confirm removal (26)'}).click();
  await expect(page.getByRole('button',{name:'Retry removal'})).toBeVisible();
  expect(batches.map(items=>items.length)).toEqual([20,6]);
  expect(batches.flat()).not.toContain(rows[26].id);
  await page.getByRole('button',{name:'Retry removal'}).click();
  await page.getByRole('button',{name:'Confirm removal (1)'}).click();
  await expect.poll(()=>batches.length).toBe(3);
  expect(batches[2]).toEqual([rows[0].id]);
  await page.getByLabel('Select page').check();
  await page.getByRole('searchbox').fill('Contact');
  await page.getByRole('searchbox').press('Enter');
  await expect(page.getByLabel('Select page')).not.toBeChecked();
});

test('today is the default range and active appointment deletion has one confirmation',async({page})=>{
  await mockOperations(page);
  const query=page.waitForRequest(r=>new URL(r.url()).pathname==='/api/staff/appointments');
  await page.route('**/api/staff/appointments/bulk-delete',route=>{
    expect(route.request().postDataJSON()).toEqual({items:[{id:booking.id,version:booking.version,idempotencyKey:expect.any(String)}]});
    return route.fulfill({json:{removed:[booking.id],failed:[]}});
  });
  await page.goto('/en/staff/calendar');
  const filters=new URL((await query).url()).searchParams;
  expect(filters.get('from')).toBe(filters.get('to'));
  await page.getByLabel('Select page').check();
  await page.getByRole('button',{name:'Delete selected'}).click();
  await expect(page.getByRole('dialog')).toContainText('possible client notifications 1');
  await page.getByRole('button',{name:'Confirm removal (1)'}).click();
  await expect(page.locator('.staff-selection')).toContainText('Removed 1 / 1');
});

for(const locale of ['ar','en'])for(const theme of ['dark','light'])test('workspace responsive '+locale+' '+theme,async({page})=>{
  test.setTimeout(90000);
  await page.addInitScript(t=>localStorage.setItem('theme',t),theme);
  await page.emulateMedia({reducedMotion:'reduce'});
  await mockOperations(page);
  for(const section of ['calendar','inquiries']){
    await page.goto('/'+locale+'/staff/'+section);
    const entry=page.locator(section==='calendar'?'.agenda-entry':'.dash-compact-row').first();
    await expect(entry).toBeVisible();
    for(const width of [320,360,390,430,768,834,1024,1280,1440]){
      await page.setViewportSize({width,height:width===390?844:960});
      const search=page.getByRole('searchbox');
      await expect(search).toHaveCSS('font-size','16px');
      const before=await search.boundingBox();
      await search.fill('بحث test');
      expect((await search.boundingBox())?.height).toBe(before?.height);
      await search.fill('');
      await search.blur();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth),section+' '+width).toBeLessThanOrEqual(1);
      if(width===390)expect((await entry.boundingBox())!.y).toBeLessThan(844);
    }
    const width=locale==='ar'?390:1440;
    await page.setViewportSize({width,height:width===390?844:960});
    await fixtureScreenshot(page,'docs/reviews/workspace-'+section+'-'+locale+'-'+theme+'.png',true);
  }
});

for(const role of ['MANAGER','RECEPTIONIST'] as const)test(role+' cannot select rows for removal',async({page})=>{
  await mockOperations(page,role);
  await page.goto('/en/staff/calendar');
  await expect(page.locator('.agenda-entry')).toBeVisible();
  await expect(page.locator('.staff-selection')).toHaveCount(0);
  if(role==='MANAGER')await expect(page.locator('a[href$="/staff/inquiries"]')).toHaveCount(0);
  else{
    await page.goto('/en/staff/inquiries');
    await expect(page.locator('.dash-compact-row')).toBeVisible();
    await expect(page.locator('.staff-selection')).toHaveCount(0);
  }
});
