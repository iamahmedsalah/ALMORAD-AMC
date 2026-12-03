import {expect, test} from '@playwright/test';

test.describe.configure({timeout: 90_000});

test('Arabic Bob accepts Enter and renders service media, sources and the workflow', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
  await page.route('**/api/chatbot/status', route => route.fulfill({json: {enabled: true}}));
  await page.goto('/ar/faq', {waitUntil: 'domcontentloaded'});
  await page.getByRole('button', {name: 'تحدث مع بوب'}).click();
  const dialog = page.getByRole('dialog', {name: 'محادثة مع بوب'});
  const input = dialog.getByRole('textbox', {name: 'اكتب رسالتك'});
  await expect(input).toBeFocused();
  await expect(input).toHaveCSS('direction', 'rtl');
  await input.fill('طب ممكن تحجزلي معاد ولا صعب');
  await input.press('Enter');
  const booking = dialog.getByRole('link', {name: /افتح صفحة الحجز/});
  await expect(booking).toHaveAttribute('href', '/ar/booking');
  await expect(booking).toHaveAttribute('target', '_blank');
  await expect(input).toHaveValue('');

  await input.fill('عايز خطوات عمل الهوية البصرية وصور وفيديو ومصادر');
  await dialog.getByRole('button', {name: 'إرسال'}).click();
  await expect(dialog.getByRole('link', {name: /بنية العلامة/})).toHaveAttribute('href', /brand-architecture\.mp4$/);
  await expect(dialog.getByRole('link', {name: /صورة توضيحية/})).toHaveAttribute('href', '/studio/services/marketing.webp');
  await expect(dialog.getByRole('link', {name: /SBA/})).toHaveAttribute('href', /^https:\/\//);
  await dialog.getByText('خطوات العمل', {exact: true}).click();
  const diagram = dialog.locator('.mc-workflow-svg svg');
  await expect(diagram).toBeVisible();
  await diagram.scrollIntoViewIfNeeded();
  await page.screenshot({path: 'docs/reviews/bob-chat-ar-mobile.png'});
  expect(await dialog.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  await input.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', {name: 'تحدث مع بوب'})).toBeFocused();
});

test('Bob tracks published state on an open English page', async ({page}) => {
  let enabled = false;
  await page.route('**/api/chatbot/status', route => route.fulfill({json: {enabled}}));
  const firstStatus = page.waitForResponse('**/api/chatbot/status');
  await page.goto('/en/faq', {waitUntil: 'domcontentloaded'});
  await (await firstStatus).finished();
  const launcher = page.getByRole('button', {name: 'Chat with Bob'});
  await expect(launcher).toHaveCount(0);
  enabled = true;
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(launcher).toBeVisible();
  await launcher.click();
  const dialog = page.getByRole('dialog', {name: 'Chat with Bob'});
  await expect(dialog).toBeVisible();
  const input = dialog.getByRole('textbox', {name: 'Type your message'});
  await input.fill('Company website');
  await input.press('Enter');
  await expect(dialog.getByRole('link', {name: /Company Websites/})).toHaveAttribute('href', '/en/services/company-websites-landing-pages');
  await expect(dialog.locator('.mc-send-flight')).toHaveCSS('animation-name', 'mc-send-flight');
  enabled = false;
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(dialog).toHaveCount(0);
  await expect(launcher).toHaveCount(0);
});

test('the admin switch saves independently of booking settings', async ({page}) => {
  const csrf = 'test-csrf-token';
  await page.route('**/api/staff/auth/session', route => route.fulfill({json: {staff: {id: 'staff-test', email: 'admin@example.invalid', role: 'ADMIN'}, csrfToken: csrf}}));
  await page.route('**/api/staff/booking-settings', route => route.fulfill({status: 503, json: {message: 'Unavailable'}}));
  let enabled = true;
  await page.route('**/api/staff/chatbot-settings', route => {
    if (route.request().method() === 'POST') {
      expect(route.request().headers()['x-csrf-token']).toBe(csrf);
      enabled = route.request().postDataJSON().enabled;
    }
    return route.fulfill({json: {enabled}});
  });
  await page.goto('/en/staff/settings', {waitUntil: 'domcontentloaded'});
  const toggle = page.getByRole('switch', {name: 'Show Bob on the public website'});
  await expect(toggle).toBeChecked();
  await toggle.click();
  await expect(toggle).not.toBeChecked();
  await expect(page.getByText('Chat setting saved.')).toBeVisible();
  await page.reload({waitUntil: 'domcontentloaded'});
  await expect(toggle).not.toBeChecked();
});
