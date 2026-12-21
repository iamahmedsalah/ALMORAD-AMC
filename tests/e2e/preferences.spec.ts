import {test,expect} from '@playwright/test';
import {fixtureScreenshot,mockOperations,schedule} from './fixtures/operations';

const id='00000000-0000-4000-8000-000000000006';
const file='apps/web/public/studio/services/marketing.webp';

for(const locale of ['ar','en'])test('booking drafts and Mora header preview · '+locale,async({page})=>{
  const ar=locale==='ar';
  await page.setViewportSize({width:ar?375:1440,height:960});
  await page.addInitScript(theme=>localStorage.setItem('theme',theme),ar?'dark':'light');
  await mockOperations(page,'ADMIN');
  let headerImage:string|undefined;
  let uploads=0,bookingPosts=0;
  await page.route('**/api/staff/booking-settings',route=>{
    if(route.request().method()==='POST'){
      bookingPosts++;
      expect(route.request().postDataJSON()).toMatchObject({durationMinutes:45,weeklyHours:[{day:1,open:'08:30',close:'17:00'},...schedule.weeklyHours.slice(1)]});
    }
    return route.fulfill({json:schedule});
  });
  await page.route('**/api/staff/chatbot-settings',route=>route.fulfill({json:{enabled:true,headerImage}}));
  await page.route('**/api/staff/chatbot-settings/header-image**',route=>{
    if(route.request().method()==='GET')return route.fulfill({path:file,contentType:'image/webp'});
    expect(route.request().headers()['x-csrf-token']).toBe('ui-fixture-csrf');
    const {image,previous}=route.request().postDataJSON();
    expect(previous).toBe(headerImage??null);
    if(image)expect(image).toMatch(/^data:image\/webp;base64,/);
    headerImage=image?id:undefined;
    uploads++;
    return route.fulfill({json:{enabled:true,headerImage}});
  });
  const tab=(name:string)=>page.getByRole('tab',{name,exact:true});
  const mora=tab(ar?'مورا':'Mora');
  const hours=tab(ar?'ساعات العمل':'Hours');
  const booking=tab(ar?'الحجز':'Booking');
  const save=page.getByRole('button',{name:ar?'حفظ الصورة':'Save image'});
  const preview=page.locator('.mora-sample .mc-head img');
  await page.goto('/'+locale+'/staff/settings');
  await page.locator('[name=durationMinutes]').fill('45');
  await hours.click();
  await page.locator('[name=open1]').fill('0830');
  await expect(page.locator('[name=open1]')).toHaveValue('08:30');
  await mora.click();
  await page.locator('.mora-options input[type=file]').setInputFiles({name:'bad.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg/>')});
  await expect(page.locator('.mora-options [role=alert]')).toBeVisible();
  await page.locator('.mora-options input[type=file]').setInputFiles(file);
  await expect(preview).toHaveAttribute('src',/^data:image/);
  await expect(page.locator('.mora-settings [role=switch]')).toHaveCSS('width','44px');
  expect(uploads).toBe(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await fixtureScreenshot(page,'docs/reviews/mora-settings-'+locale+'.png');
  await save.click();
  await expect(preview).toHaveJSProperty('src',new URL('/api/staff/chatbot-settings/header-image?id='+id,page.url()).href);
  await expect.poll(()=>preview.evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  expect(bookingPosts).toBe(0);
  await page.getByRole('button',{name:ar?'إزالة الصورة':'Remove image'}).click();
  await expect(preview).toHaveCount(0);
  await save.click();
  await expect.poll(()=>uploads).toBe(2);
  await booking.click();
  await expect(page.locator('[name=durationMinutes]')).toHaveValue('45');
  await page.locator('.dash-sticky-save button').click();
  await expect.poll(()=>bookingPosts).toBe(1);
  await page.goto('/'+locale+'/staff');
  await expect(page.locator('.profile-heading')).toBeVisible();
  await fixtureScreenshot(page,'docs/reviews/profile-'+locale+'.png');
});

test('public Mora image only appears inside the open conversation header',async({page})=>{
  await page.route('**/api/chatbot/status',route=>route.fulfill({json:{enabled:true,headerImage:id}}));
  await page.route('**/api/chatbot/header-image**',route=>route.fulfill({path:file,contentType:'image/webp'}));
  await page.goto('/en/about');
  await expect(page.locator('.mc-launcher svg').first()).toBeVisible();
  await expect(page.locator('.mc-launcher img')).toHaveCount(0);
  await page.locator('.mc-launcher').click();
  await expect(page.locator('.mc-head img')).toBeVisible();
  await expect(page.locator('.mc-head img')).toHaveJSProperty('src',new URL('/api/chatbot/header-image?id='+id,page.url()).href);
  await expect.poll(()=>page.locator('.mc-head img').evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
});
