import {expect, test} from '@playwright/test';

test.describe.configure({timeout: 90_000});

test('Arabic Bob accepts Enter and renders service media, sources and the workflow', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
  await page.route('**/api/chatbot/status', route => route.fulfill({json: {enabled: true}}));
  let completeWorkflow: () => void = () => {};
  const pendingWorkflow = new Promise<void>(resolve => {completeWorkflow = resolve;});
  await page.route('**/api/chatbot/reply', async route => {
    const input = route.request().postDataJSON();
    expect(input.locale).toBe('ar');
    if (input.message.includes('تحجزلي')) {
      expect(input.history).toEqual([]);
      return route.fulfill({json: {
        text: 'افتح صفحة الحجز واختار الخدمة.',
        links: [{kind: 'page', href: '/ar/booking', label: 'افتح صفحة الحجز'}],
      }});
    }
    expect(input.history).toHaveLength(2);
    expect(input.history[0].content).toContain('تحجزلي');
    await pendingWorkflow;
    return route.fulfill({json: {
      text: 'دي خطوات عمل الهوية البصرية.',
      topic: 'branding',
      links: [
        {kind: 'source', href: 'https://www.sba.gov/counseling/plan-your-business/', label: 'SBA'},
        {kind: 'image', href: '/studio/services/marketing.webp', label: 'صورة توضيحية'},
        {kind: 'video', href: '/studio/monitor/videos/amc-01-brand-architecture.mp4', label: 'بنية العلامة'},
      ],
      diagram: {title: 'خطوات العمل', steps: ['فهم أهداف العلامة', 'التصميم', 'تسليم دليل الهوية']},
    }});
  });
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
  const loading = dialog.locator('.mc-reply-status');
  try {
    await expect(loading.locator('.mc-typing-label')).toHaveText('بوب بيحضّر الرد…');
    await expect(loading.locator('.mc-reply-mascot svg')).toBeVisible();
    await expect(loading.locator('.mc-reply-mascot')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(loading.locator('.mc-reply-loading')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(loading.locator('.mc-reply-mascot svg')).toHaveCSS('animation-name', 'none');
    await expect(loading.locator('.mc-reply-dots > span').first()).toHaveCSS('animation-name', 'none');
    expect(await loading.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  } finally {
    completeWorkflow();
  }
  await expect(dialog.getByRole('link', {name: /بنية العلامة/})).toHaveAttribute('href', /brand-architecture\.mp4$/);
  await expect(loading).toBeEmpty();
  await expect(dialog.getByRole('link', {name: /صورة توضيحية/})).toHaveAttribute('href', '/studio/services/marketing.webp');
  await expect(dialog.getByRole('link', {name: /SBA/})).toHaveAttribute('href', /^https:\/\//);
  await dialog.getByText('خطوات العمل', {exact: true}).click();
  const diagram = dialog.locator('.mc-workflow-svg svg');
  await expect(diagram).toBeVisible();
  await diagram.scrollIntoViewIfNeeded();
  expect(await dialog.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  await input.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', {name: 'تحدث مع بوب'})).toBeFocused();
});

test('Bob tracks published state on an open English page', async ({page}) => {
  let enabled = false;
  await page.route('**/api/chatbot/status', route => route.fulfill({json: {enabled}}));
  await page.route('**/api/chatbot/reply', route => enabled ? route.fulfill({json: {
    text: 'A company website can give visitors a clear path to reach your team.',
    links: [{kind: 'page', href: '/en/services/company-websites-landing-pages', label: 'Company Websites'}],
    topic: 'company-websites-landing-pages',
  }}) : route.fulfill({status: 403, json: {code: 'CHAT_DISABLED'}}));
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
  await input.fill('Show me how it works');
  await input.press('Enter');
  await expect(dialog).toHaveCount(0);
  await expect(launcher).toHaveCount(0);
});

test('Bob shows pending feedback and retries without duplicating the visitor message', async ({page}) => {
  await page.route('**/api/chatbot/status', route => route.fulfill({json: {enabled: true}}));
  let calls = 0;
  let completeFirstRequest: () => void = () => {};
  const pending = new Promise<void>(resolve => {completeFirstRequest = resolve;});
  await page.route('**/api/chatbot/reply', async route => {
    expect(route.request().postDataJSON()).toEqual({locale: 'en', message: 'Show me the steps', history: []});
    if (++calls === 1) {
      await pending;
      return route.fulfill({status: 503, json: {code: 'CHAT_UNAVAILABLE'}});
    }
    return route.fulfill({json: {text: 'Which service are you interested in?'}});
  });
  await page.goto('/en/faq', {waitUntil: 'domcontentloaded'});
  await page.getByRole('button', {name: 'Chat with Bob'}).click();
  const dialog = page.getByRole('dialog', {name: 'Chat with Bob'});
  const input = dialog.getByRole('textbox');
  await input.fill('Show me the steps');
  await input.press('Enter');
  const loading = dialog.locator('.mc-reply-status');
  try {
    await expect(loading.locator('.mc-typing-label')).toHaveText('Bob is preparing a reply…');
    await expect(loading.locator('.mc-reply-mascot svg')).toHaveCSS('animation-name', 'mc-reply-hop');
    await expect(loading.locator('.mc-reply-dots > span')).toHaveCount(3);
    await expect(loading.locator('.mc-reply-dots > span').first()).toHaveCSS('animation-name', 'mc-dot');
    await expect(loading.locator('.mc-typing-label')).toHaveText('Bob is still working on your reply…');
    await expect(dialog.getByRole('button', {name: 'Send message'})).toHaveAttribute('aria-busy', 'true');
  } finally {
    completeFirstRequest();
  }
  await expect(dialog.getByRole('link', {name: /Open booking/})).toBeVisible();
  await expect(loading).toBeEmpty();
  const retry = dialog.getByRole('button', {name: 'Try again'});
  await expect(retry.locator('svg')).toBeVisible();
  await retry.click();
  await expect(dialog.getByText('Which service are you interested in?')).toBeVisible();
  await expect(dialog.getByText('Show me the steps', {exact: true})).toHaveCount(1);
});

test('Bob waits for the rate limit to clear before sending or retrying', async ({page}) => {
  await page.clock.install();
  await page.route('**/api/chatbot/status', route => route.fulfill({json: {enabled: true}}));
  const original = 'Tell me about your services';
  let calls = 0;
  await page.route('**/api/chatbot/reply', route => {
    expect(route.request().postDataJSON()).toEqual({locale: 'en', message: original, history: []});
    if (++calls === 1) {
      return route.fulfill({status: 429, json: {code:'CHAT_RATE_LIMIT', scope:'client', retryAfterSeconds:60}});
    }
    return route.fulfill({json: {text: 'Which service are you interested in?'}});
  });
  await page.goto('/en/faq', {waitUntil: 'domcontentloaded'});
  await page.getByRole('button', {name: 'Chat with Bob'}).click();
  const dialog = page.getByRole('dialog', {name: 'Chat with Bob'});
  const input = dialog.getByRole('textbox');
  const retry = dialog.locator('.mc-retry');
  await input.fill(original);
  await input.press('Enter');
  await expect(retry).toBeDisabled();
  await expect(retry).toHaveAccessibleName(/Try again in/);
  await input.fill('Keep this draft');
  await input.press('Enter');
  expect(calls).toBe(1);
  await page.clock.fastForward(61_000);
  await expect(retry).toBeEnabled();
  await retry.click();
  await expect(dialog.getByText('Which service are you interested in?')).toBeVisible();
  await expect(dialog.getByText(original, {exact:true})).toHaveCount(1);
  await expect(input).toHaveValue('Keep this draft');
  expect(calls).toBe(2);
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
