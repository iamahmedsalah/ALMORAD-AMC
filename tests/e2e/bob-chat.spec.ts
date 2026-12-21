import {expect, test} from '@playwright/test';

test.describe.configure({timeout: 90_000});

test('Mora blinks, follows the pointer, and greets visitors in the corner', async ({page}) => {
  await page.setViewportSize({width: 1280, height: 800});
  await page.emulateMedia({reducedMotion: 'no-preference'});
  await page.addInitScript(() => {
    Math.random = () => .05;
    const observeBlink = new MutationObserver(entries => {
      const blinked = entries.some(({target}) => target instanceof SVGSVGElement
        && target.matches('.mc-launcher .mascot.blinking'));
      if (blinked) {
        document.documentElement.dataset.bobBlinked = 'true';
        observeBlink.disconnect();
      }
    });
    observeBlink.observe(document, {subtree: true, attributes: true, attributeFilter: ['class']});
  });
  await page.route('**/api/chatbot/status', route => route.fulfill({json: {enabled: true}}));
  await page.goto('/en/faq', {waitUntil: 'domcontentloaded'});
  const root = page.locator('.mc');
  const launcher = page.getByRole('button', {name: 'Chat with Mora'});
  const mascot = launcher.locator('.mascot');
  await expect(launcher).toBeVisible();
  await page.mouse.move(600, 320);
  await expect.poll(() => mascot.evaluate(element => element.style.getPropertyValue('--px'))).toMatch(/^-/);
  await expect(page.locator('html')).toHaveAttribute('data-bob-blinked', 'true');
  await expect(root).toHaveAttribute('data-act', 'wave2');
  await expect(mascot.locator('.arm-free')).toHaveCSS('opacity', '1');
  await launcher.focus();
  await launcher.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('textbox')).toBeFocused();
});

for (const locale of ['ar', 'en'] as const) {
  test(`Mora performs local chat gestures in ${locale}`, async ({page}) => {
    const ar = locale === 'ar';
    await page.setViewportSize(ar ? {width: 360, height: 800} : {width: 834, height: 980});
    await page.emulateMedia({reducedMotion: 'no-preference'});
    await page.addInitScript(theme => localStorage.setItem('theme', theme), ar ? 'dark' : 'light');
    await page.route('**/api/chatbot/status', route => route.fulfill({json: {enabled: true}}));
    let replies = 0;
    await page.route('**/api/chatbot/reply', route => {
      replies++;
      expect(route.request().postDataJSON().history).toEqual([]);
      return route.fulfill({json: {text: 'Public branding information'}});
    });
    await page.goto(`/${locale}/faq`, {waitUntil: 'domcontentloaded'});
    await page.getByRole('button', {name: ar ? 'تحدث مع مورا' : 'Chat with Mora'}).click();
    const dialog = page.getByRole('dialog');
    const input = dialog.getByRole('textbox');
    const root = page.locator('.mc');
    const launcher = root.locator('.mc-launcher');
    const mascot = launcher.locator('.mascot');
    await expect(root).toHaveAttribute('data-variant', ar ? 'orange' : 'navy');
    await expect(mascot.locator('radialGradient stop').first()).toHaveCSS('stop-color', ar ? 'rgb(244, 118, 33)' : 'rgb(11, 31, 68)');
    await expect(mascot.locator('.brow-l path')).toHaveCSS('fill', ar ? 'rgb(17, 37, 72)' : 'rgb(246, 237, 215)');
    await expect(dialog.locator('.mc-title')).toHaveText(ar ? 'مورا' : 'Mora');
    const ask = async (message: string) => {
      await input.fill(message);
      await input.press('Enter');
    };

    await dialog.getByRole('button', {name: ar ? 'وريني حركة' : 'Show me a move'}).click();
    await expect(root).toHaveAttribute('data-act', 'dance');
    await expect(launcher.locator('.mc-wrap')).toHaveCSS('animation-name', 'mc-action-groove');
    await expect(launcher.locator('.mc-tilt')).toHaveCSS('transform', `matrix(1, 0, 0, 1, ${ar ? 20 : -20}, 0)`);
    const danceReply = dialog.getByText(ar ? 'دي رقصة مورا!' : 'Here’s Mora’s dance!');
    await expect(danceReply).toBeVisible();
    await expect(danceReply.locator('..')).toHaveCSS('opacity', '1');
    await test.info().attach('bob-dance', {body: await page.screenshot(), contentType: 'image/png'});

    const panel = await dialog.boundingBox();
    await ask(ar ? 'خد لفة' : 'Could you take a walk?');
    await expect(root).toHaveAttribute('data-act', 'walk');
    await expect(launcher).toHaveCSS('animation-name', 'mc-action-stroll');
    await expect.poll(async () => {
      const bounds = await launcher.boundingBox();
      return ar ? bounds!.x > 45 : bounds!.x + bounds!.width < 790;
    }).toBe(true);
    expect(await dialog.boundingBox()).toEqual(panel);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(root).not.toHaveAttribute('data-act', 'walk', {timeout: 5000});

    await ask(ar ? 'لوّح بالإيدين الاتنين' : 'Wave with both hands');
    await expect(root).toHaveAttribute('data-act', 'wave2');
    await expect(launcher.locator('.arm-free')).toHaveCSS('opacity', '1');
    await page.emulateMedia({reducedMotion: 'reduce'});
    await expect(root).not.toHaveAttribute('data-act', 'wave2');
    await ask(ar ? 'نط شوية' : 'Hop up, please');
    await expect(dialog.getByText(ar ? /حسب إعداد تقليل الحركة/ : /reduced motion enabled/)).toBeVisible();
    await expect(launcher.locator('.mc-wrap')).toHaveCSS('animation-name', 'none');
    expect(replies).toBe(0);

    await ask(ar ? 'اشرحلي خدمات الهوية' : 'How does branding work?');
    await expect(dialog.getByText('Public branding information')).toBeVisible();
    expect(replies).toBe(1);
  });
}

test('Arabic Mora accepts Enter and renders service media, sources and the workflow', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
  await page.route('**/api/chatbot/status', route => route.fulfill({json: {enabled: true}}));
  let completeWorkflow: () => void = () => {};
  const pendingWorkflow = new Promise<void>(resolve => {completeWorkflow = resolve;});
  await page.route('**/api/chatbot/reply', async route => {
    const input = route.request().postDataJSON();
    expect(input.locale).toBe('ar');
    if (input.message === 'إزاي أستخدم صفحة الحجز؟') {
      expect(input.history).toEqual([]);
      return route.fulfill({json: {
        text: 'افتح صفحة الحجز واختار الخدمة.',
        links: [{kind: 'page', href: '/ar/booking', label: 'افتح صفحة الحجز'}],
      }});
    }
    expect(input.history).toHaveLength(2);
    expect(input.history[0].content).toBe('إزاي أستخدم صفحة الحجز؟');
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
  await page.getByRole('button', {name: 'تحدث مع مورا'}).click();
  const dialog = page.getByRole('dialog', {name: 'محادثة مع مورا'});
  const input = dialog.getByRole('textbox', {name: 'اكتب رسالتك'});
  await expect(input).toBeFocused();
  await expect(input).toHaveCSS('direction', 'rtl');
  await input.fill('إزاي أستخدم صفحة الحجز؟');
  await input.press('Enter');
  const booking = dialog.getByRole('link', {name: /افتح صفحة الحجز/});
  await expect(booking).toHaveAttribute('href', '/ar/booking');
  await expect(booking).toHaveAttribute('target', '_blank');
  await expect(input).toHaveValue('');

  await input.fill('عايز خطوات عمل الهوية البصرية وصور وفيديو ومصادر');
  await dialog.getByRole('button', {name: 'إرسال'}).click();
  const loading = dialog.locator('.mc-reply-status');
  try {
    await expect(loading.locator('.mc-typing-label')).toHaveText('مورا بتحضّر الرد…');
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
  await expect(page.getByRole('button', {name: 'تحدث مع مورا'})).toBeFocused();
});

test('Mora tracks published state on an open English page', async ({page}) => {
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
  const launcher = page.getByRole('button', {name: 'Chat with Mora'});
  await expect(launcher).toHaveCount(0);
  enabled = true;
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(launcher).toBeVisible();
  await launcher.click();
  const dialog = page.getByRole('dialog', {name: 'Chat with Mora'});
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

for (const locale of ['ar', 'en'] as const) {
  test(`Mora verifies appointment access and keeps booking details private in ${locale}`, async ({page}) => {
    test.skip(process.env.NEXT_PUBLIC_BOB_IN_CHAT_BOOKING === 'true', 'Verifies the original lookup when inline booking is disabled');
    const ar = locale === 'ar';
    await page.setViewportSize(ar ? {width: 360, height: 800} : {width: 834, height: 980});
    await page.emulateMedia({reducedMotion: ar ? 'reduce' : 'no-preference'});
    await page.addInitScript(theme => localStorage.setItem('theme', theme), ar ? 'dark' : 'light');
    await page.route('**/api/chatbot/status', route => route.fulfill({json: {enabled: true}}));
    const id = 'e3b13221-e184-4bfb-ba38-49d6e143cf07';
    const token = 'a'.repeat(64);
    const fragment = `#id=${id}&token=${token}`;
    let bookingCalls = 0;
    let modelCalls = 0;
    await page.route('**/api/booking/manage', async route => {
      expect(route.request().postDataJSON()).toEqual({id, token});
      if (++bookingCalls === 2) return route.fulfill({status: 401, json: {message: 'Expired'}});
      return route.fulfill({json: {booking: {
        status: 'CONFIRMED', meetingType: 'ONLINE', serviceSlug: 'branding',
        startsAt: '2027-03-10T13:00:00.000Z', timezone: 'Africa/Cairo', isDemo: false,
        email: 'customer@example.invalid', meetingUrl: 'https://meet.google.com/example',
      }}});
    });
    const ordinaryMessage = ar ? 'اشرحلي خدمات الهوية' : 'How does branding work?';
    await page.route('**/api/chatbot/reply', route => {
      modelCalls += 1;
      expect(route.request().postDataJSON()).toEqual({locale, message: ordinaryMessage, history: []});
      return route.fulfill({json: {text: 'Public branding information'}});
    });

    await page.goto(`/${locale}/faq`, {waitUntil: 'domcontentloaded'});
    await page.getByRole('button', {name: ar ? 'تحدث مع مورا' : 'Chat with Mora'}).click();
    const dialog = page.getByRole('dialog');
    const input = dialog.getByRole('textbox');
    const ask = async (text: string) => {
      await input.fill(text);
      await input.press('Enter');
    };
    const question = ar ? 'ميعادي إمتى؟' : 'Is my appointment confirmed?';
    await dialog.getByRole('button', {name: ar ? 'حالة حجزي' : 'My booking status'}).click();
    const manage = dialog.getByRole('link', {name: ar ? 'افتح صفحة موعدي' : 'Open my appointment'});
    await expect(manage).toHaveAttribute('href', `/${locale}/booking/manage`);
    expect(await manage.getAttribute('target')).toBeNull();
    expect(bookingCalls).toBe(0);

    await page.evaluate(value => sessionStorage.setItem('amc-appointment', value), fragment);
    await ask(question);
    await expect(dialog.getByText(ar ? /مؤكد.*بتوقيت القاهرة.*عبر الإنترنت/s : /Confirmed.*3:00 PM.*Cairo time.*Online/s)).toBeVisible();
    await expect(dialog.getByText('customer@example.invalid')).toHaveCount(0);
    await expect(dialog.getByRole('link', {name: /meet\.google\.com/})).toHaveCount(0);
    expect(await dialog.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    await test.info().attach('booking-summary', {body: await dialog.screenshot({animations: 'disabled'}), contentType: 'image/png'});

    await ask(question);
    await expect(dialog.getByText(ar ? /انتهت صلاحيته/ : /invalid or expired/)).toBeVisible();
    await ask(`https://example.invalid/${locale}/booking/manage${fragment}`);
    await expect(dialog.getByText(ar ? 'رابط حجز خاص' : 'Private booking link', {exact: true})).toBeVisible();
    await expect(dialog.getByText(ar ? /في التبويب نفسه/ : /in this tab/)).toBeVisible();
    await expect(dialog.getByText(token, {exact: false})).toHaveCount(0);
    expect(bookingCalls).toBe(2);
    expect(modelCalls).toBe(0);

    await ask(ordinaryMessage);
    await expect(dialog.getByText('Public branding information')).toBeVisible();
    expect(modelCalls).toBe(1);
  });
}

test('Mora shows pending feedback and retries without duplicating the visitor message', async ({page}) => {
  await page.addInitScript(() => localStorage.setItem('theme', 'light'));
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
  await page.getByRole('button', {name: 'Chat with Mora'}).click();
  const dialog = page.getByRole('dialog', {name: 'Chat with Mora'});
  const input = dialog.getByRole('textbox');
  await input.fill('Show me the steps');
  await input.press('Enter');
  const loading = dialog.locator('.mc-reply-status');
  try {
    await expect(loading.locator('.mc-typing-label')).toHaveText('Mora is preparing a reply…');
    await expect(loading.locator('.mc-reply-mascot svg')).toHaveCSS('animation-name', 'mc-reply-hop');
    await expect(loading.locator('.mc-reply-mascot radialGradient stop').first()).toHaveCSS('stop-color', 'rgb(11, 31, 68)');
    await expect(loading.locator('.mc-reply-dots > span')).toHaveCount(3);
    await expect(loading.locator('.mc-reply-dots > span').first()).toHaveCSS('animation-name', 'mc-dot');
    await expect(loading.locator('.mc-typing-label')).toHaveText('Mora is still working on your reply…');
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

test('Mora waits for the rate limit to clear before sending or retrying', async ({page}) => {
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
  await page.getByRole('button', {name: 'Chat with Mora'}).click();
  const dialog = page.getByRole('dialog', {name: 'Chat with Mora'});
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
  await page.getByRole('tab',{name:'Mora'}).click();
  const toggle = page.getByRole('switch', {name: 'Show Mora on the public website'});
  await expect(toggle).toBeChecked();
  await toggle.click();
  await expect(toggle).not.toBeChecked();
  await expect(page.getByText('Chat setting saved.')).toBeVisible();
  await page.reload({waitUntil: 'domcontentloaded'});
  await page.getByRole('tab',{name:'Mora'}).click();
  await expect(toggle).not.toBeChecked();
});
