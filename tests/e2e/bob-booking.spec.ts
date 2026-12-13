import {expect, test} from '@playwright/test';
import {services, type CreateBooking} from '../../packages/shared/src/index';

const bookingEnabled = process.env.NEXT_PUBLIC_BOB_IN_CHAT_BOOKING === 'true';
const bookingId = 'e3b13221-e184-4bfb-ba38-49d6e143cf07';
const token = 'a'.repeat(64);
const first = {startsAt: '2027-01-11T13:00:00.000Z', endsAt: '2027-01-11T13:30:00.000Z'};
const alternative = {startsAt: '2027-01-11T14:00:00.000Z', endsAt: '2027-01-11T14:30:00.000Z'};

test.describe.configure({timeout: 90_000});
test.use({actionTimeout: 10_000});

for (const locale of ['ar', 'en'] as const) {
  test.describe(`inline status in ${locale}`, () => {
    const ar = locale === 'ar';
    test.use(ar ? {hasTouch: true, isMobile: true, viewport: {width: 360, height: 800}} : {viewport: {width: 834, height: 980}});

    test('recovers an appointment link privately and reveals status after verification', async ({page}) => {
      test.skip(!bookingEnabled, 'Requires a web build with NEXT_PUBLIC_BOB_IN_CHAT_BOOKING=true');
      const expired = 'b'.repeat(64);
      const identifier = ar ? '+201000000000' : 'customer@example.invalid';
      const ordinary = ar ? 'اشرح الهوية البصرية' : 'How does branding work?';
      let recoveryCalls = 0;
      let statusCalls = 0;
      let modelCalls = 0;
      await page.emulateMedia({reducedMotion: ar ? 'no-preference' : 'reduce'});
      await page.addInitScript(theme => localStorage.setItem('theme', theme), ar ? 'dark' : 'light');
      await page.route('**/api/chatbot/status', route => route.fulfill({json: {enabled: true}}));
      await page.route('**/api/booking/recover', route => {
        expect(route.request().postDataJSON()).toEqual({identifier, locale});
        recoveryCalls++;
        return route.fulfill({status: 201, json: {accepted: true}});
      });
      await page.route('**/api/booking/manage', route => {
        statusCalls++;
        const data = route.request().postDataJSON();
        expect(data).toEqual({id: bookingId, token: statusCalls === 1 ? expired : token});
        if (statusCalls === 1) return route.fulfill({status: 401, json: {message: 'Expired'}});
        return route.fulfill({status: 201, json: {booking: {status: 'CONFIRMED', startsAt: first.startsAt, timezone: 'Africa/Cairo',
          meetingType: 'ONLINE', serviceSlug: 'branding', isDemo: false, reference: 'AMC-LOOKUP-TEST', email: 'hidden@example.invalid'}}});
      });
      await page.route('**/api/chatbot/reply', route => {
        expect(route.request().postDataJSON()).toEqual({locale, message: ordinary, history: []});
        modelCalls++;
        return route.fulfill({json: {text: 'Public branding information'}});
      });

      await page.goto(`/${locale}/faq`, {waitUntil: 'domcontentloaded'});
      const launcher = page.getByRole('button', {name: ar ? 'تحدث مع مورا' : 'Chat with Mora'});
      if (ar) await launcher.tap(); else await launcher.click();
      const dialog = page.getByRole('dialog');
      const composer = dialog.getByRole('textbox', {name: ar ? 'اكتب رسالتك' : 'Type your message'});
      if (ar) {
        await composer.fill('عايز أستعلم عن الميعاد');
        await composer.press('Enter');
      } else {
        await dialog.getByRole('button', {name: 'My booking status', exact: true}).click();
      }
      const section = dialog.getByRole('region', {name: ar ? 'حالة موعدي' : 'My appointment status'});
      const identityInput = section.getByRole('textbox', {name: ar ? 'البريد أو رقم الهاتف المستخدم في الحجز' : 'Email or phone used to book'});
      await expect(composer).toHaveCount(0);
      await identityInput.fill(identifier);
      await test.info().attach('appointment-recovery', {body: await section.screenshot({animations: 'disabled'}), contentType: 'image/png'});
      const sendLink = section.getByRole('button', {name: ar ? 'أرسل رابط موعدي' : 'Email my appointment link'});
      if (ar) await sendLink.tap(); else await sendLink.click();
      await expect(section.getByRole('status')).toContainText(ar ? 'لو فيه موعد قادم مطابق' : 'matching upcoming appointment');
      expect(statusCalls).toBe(0);
      expect(recoveryCalls).toBe(1);
      await expect(section.getByText('AMC-LOOKUP-TEST')).toHaveCount(0);
      await section.getByRole('button', {name: ar ? 'معايا الرابط الخاص' : 'I have my private link'}).click();
      const link = section.getByLabel(ar ? 'رابط موعدي من الإيميل' : 'Appointment link from your email');
      const verify = section.getByRole('button', {name: ar ? 'اعرض حالة الموعد' : 'View appointment status'});
      const path = (key: string) => `/${locale}/booking/manage#id=${bookingId}&token=${key}`;
      await link.fill('https://other.example.invalid' + path(token));
      await verify.click();
      await expect(section.getByRole('alert')).toBeVisible();
      expect(statusCalls).toBe(0);
      await link.fill(new URL(path(expired), page.url()).href);
      await verify.click();
      await expect(section.getByRole('alert')).toContainText(ar ? 'انتهت صلاحيته' : 'invalid or expired');
      await link.fill(new URL(path(token), page.url()).href);
      await verify.click();
      await expect(section.getByText('AMC-LOOKUP-TEST')).toBeVisible();
      await expect(section.getByText(ar ? /حالة حجزك.*مؤكد/ : /Your appointment.*Confirmed/)).toBeVisible();
      await expect(section.getByRole('link', {name: ar ? 'افتح صفحة موعدي' : 'Open my appointment'})).toHaveAttribute('href', new URL(path(token), page.url()).href);
      await expect(dialog.getByText('hidden@example.invalid')).toHaveCount(0);
      expect(statusCalls).toBe(2);
      expect(modelCalls).toBe(0);

      await composer.fill(ordinary);
      await composer.press('Enter');
      await expect(dialog.getByText('Public branding information')).toBeVisible();
      expect(modelCalls).toBe(1);
    });
  });
}

test.describe('touch booking controls', () => {
  test.use({hasTouch: true, isMobile: true, viewport: {width: 360, height: 800}});

  test('swipes the Arabic service menu and uses the icon controls by touch', async ({page, browserName}) => {
    test.skip(!bookingEnabled || browserName !== 'chromium', 'Uses the feature-enabled build and Chromium touch events');
    await page.route('**/api/chatbot/status', route => route.fulfill({json: {enabled: true}}));
    await page.route('**/api/booking/config', route => route.fulfill({json: {enabled: true, schedule: {
      serviceSlugs: services.map(service => service.slug), timezone: 'Africa/Cairo', lookaheadDays: 30, durationMinutes: 30,
      onlineEnabled: true, inPersonEnabled: false, isDemo: false,
    }}}));
    await page.route('**/api/booking/slots?*', route => route.fulfill({json: {slots: [], timezone: 'Africa/Cairo'}}));
    await page.goto('/ar/faq', {waitUntil: 'domcontentloaded'});
    await page.getByRole('button', {name: 'تحدث مع مورا'}).tap();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', {name: 'حجز اجتماع', exact: true}).tap();
    const service = dialog.getByRole('combobox', {name: 'الخدمة', exact: true});
    const close = dialog.getByRole('button', {name: 'اقفل خطوات الحجز'});
    await expect(service).toHaveCSS('min-height', '48px');
    await expect(close).toHaveCSS('width', '48px');
    await service.tap();
    const menu = page.getByRole('listbox');
    const viewport = menu.locator('[data-radix-select-viewport]');
    await expect(menu).toHaveCSS('opacity', '1');
    await expect(menu.getByRole('option').first()).toHaveCSS('min-height', '48px');
    const bounds = (await viewport.boundingBox())!;
    const x = bounds.x + bounds.width / 2;
    const y = bounds.y + bounds.height * .8;
    const scrollRegion = await viewport.evaluate((element, point) => ({
      scrollHeight: element.scrollHeight, height: element.clientHeight, touchAction: getComputedStyle(element).touchAction,
      hit: element.contains(document.elementFromPoint(point.x, point.y)),
    }), {x, y});
    expect(scrollRegion.hit, JSON.stringify(scrollRegion)).toBe(true);
    expect(scrollRegion.scrollHeight, JSON.stringify(scrollRegion)).toBeGreaterThan(scrollRegion.height);
    const cdp = await page.context().newCDPSession(page);
    try {
      const point = {x: Math.round(x), y: Math.round(y), id: 0, force: 1};
      await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [point]});
      for (let index = 1; index <= 8; index++) {
        await page.evaluate(() => new Promise(requestAnimationFrame));
        await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{...point, y: point.y - Math.round(bounds.height * index * .075)}]});
      }
      await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
    } finally {
      await cdp.detach();
    }
    await expect.poll(() => viewport.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
    await expect.poll(() => viewport.evaluate(async element => {
      const scrollTop = element.scrollTop;
      await new Promise(resolve => setTimeout(resolve, 200));
      return element.scrollTop === scrollTop;
    })).toBe(true);
    await expect(menu).toBeVisible();
    await test.info().attach('booking-touch', {body: await page.screenshot(), contentType: 'image/png'});
    const lastService = services.at(-1)!.ar;
    await menu.getByRole('option', {name: lastService, exact: true}).tap();
    await expect(service).toContainText(lastService);
    await dialog.getByRole('button', {name: 'متابعة', exact: true}).tap();
    await expect(dialog.locator('.mc-booking-stage')).toHaveAttribute('data-step', 'slots');
    await dialog.getByRole('button', {name: 'رجوع', exact: true}).tap();
    await expect(service).toContainText(lastService);
    await close.tap();
    await expect(dialog.getByRole('textbox', {name: 'اكتب رسالتك'})).toBeVisible();
  });
});

for (const locale of ['ar', 'en'] as const) {
  test(`Mora books a meeting inside chat in ${locale}`, async ({page}) => {
    test.skip(!bookingEnabled, 'Requires a web build with NEXT_PUBLIC_BOB_IN_CHAT_BOOKING=true');
    const ar = locale === 'ar';
    await page.setViewportSize({width: ar ? 360 : 834, height: ar ? 800 : 980});
    await page.emulateMedia({reducedMotion: ar ? 'no-preference' : 'reduce'});
    await page.addInitScript(theme => localStorage.setItem('theme', theme), ar ? 'dark' : 'light');
    await page.clock.setFixedTime(new Date('2027-01-09T22:15:00Z'));
    await page.route('**/api/chatbot/status', route => route.fulfill({json: {enabled: true}}));
    let chatCalls = 0;
    await page.route('**/api/chatbot/reply', route => {
      chatCalls += 1;
      expect(route.request().postDataJSON()).toEqual({locale, message: ar ? 'اشرح الهوية البصرية' : 'How does branding work?', history: []});
      return route.fulfill({status: 503, json: {code: 'CHAT_UNAVAILABLE'}});
    });
    await page.route('**/api/booking/config', route => route.fulfill({json: {enabled: true, schedule: {
      serviceSlugs: services.map(service => service.slug), timezone: 'Africa/Cairo', lookaheadDays: 30, durationMinutes: 30,
      onlineEnabled: true, inPersonEnabled: true, officeAddressAr: 'مقر الاختبار', officeAddressEn: 'Test studio', isDemo: false,
    }}}));
    const attempts: CreateBooking[] = [];
    await page.route('**/api/booking/slots?*', route => {
      expect(Object.fromEntries(new URL(route.request().url()).searchParams)).toEqual({date: '2027-01-11', service: 'branding', format: 'ONLINE', duration: '30'});
      return route.fulfill({json: {slots: attempts.length ? [alternative] : [first], timezone: 'Africa/Cairo'}});
    });
    const appointment = {id: bookingId, reference: 'AMC-BOB-TEST-01', timezone: 'Africa/Cairo', status: 'CONFIRMED', meetingType: 'ONLINE', serviceSlug: 'branding', isDemo: false};
    await page.route('**/api/booking/create', route => {
      const input = route.request().postDataJSON() as CreateBooking;
      attempts.push(input);
      if (attempts.length === 1) {
        return ar ? route.abort('failed') : route.fulfill({status: 409, json: {message: 'Slot unavailable'}});
      }
      return route.fulfill({status: 201, json: {booking: {...appointment, startsAt: input.startsAt}, token, notification: 'PENDING'}});
    });
    await page.route('**/api/booking/manage', route => {
      expect(route.request().postDataJSON()).toEqual({id: bookingId, token});
      return route.fulfill({json: {booking: {...appointment, startsAt: attempts.at(-1)?.startsAt}}});
    });

    await page.goto(`/${locale}/faq`, {waitUntil: 'domcontentloaded'});
    const launcher = page.getByRole('button', {name: ar ? 'تحدث مع مورا' : 'Chat with Mora'});
    await launcher.click();
    const dialog = page.getByRole('dialog');
    const composer = dialog.getByRole('textbox', {name: ar ? 'اكتب رسالتك' : 'Type your message'});
    await composer.fill(ar ? 'عايز أحجز بكرة' : 'Book a meeting tomorrow');
    await composer.press('Enter');
    await expect(composer).toHaveCount(0);
    const progress = dialog.getByRole('list', {name: ar ? 'خطوات الحجز' : 'Booking steps'});
    const current = progress.locator('[aria-current="step"]');
    await expect(current).toContainText(ar ? 'الخدمة' : 'Service');
    const service = dialog.getByRole('combobox', {name: ar ? 'الخدمة' : 'Service', exact: true});
    await service.press('Enter');
    const menu = page.getByRole('listbox');
    await expect(menu).toHaveClass(/mc-booking-menu/);
    await expect(menu).toHaveCSS('direction', ar ? 'rtl' : 'ltr');
    await expect(menu).toHaveCSS('animation-name', ar ? 'mc-booking-enter' : 'none');
    await expect(menu.getByRole('option')).toHaveCount(11);
    await test.info().attach('booking-dropdown', {body: await page.screenshot(), contentType: 'image/png'});
    await page.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);
    await expect(dialog).toBeVisible();
    await expect(service).toBeFocused();
    const lastService = services.at(-1)![locale];
    await service.click();
    await menu.getByRole('option', {name: lastService, exact: true}).click();
    await expect(service).toContainText(lastService);
    await expect(menu).toHaveCount(0);
    await service.press('Enter');
    await menu.getByRole('option', {name: ar ? 'بناء الهوية والعلامة التجارية' : 'Branding', exact: true}).click();
    await expect(menu).toHaveCount(0);
    const format = dialog.getByRole('combobox', {name: ar ? 'نوع الاجتماع' : 'Meeting format', exact: true});
    await format.press('Enter');
    await page.keyboard.press('Home');
    await page.keyboard.press('Enter');
    await expect(format).toContainText(ar ? 'عبر الإنترنت' : 'Online');
    await expect(menu).toHaveCount(0);
    const duration = dialog.getByRole('combobox', {name: ar ? 'مدة الاجتماع' : 'Meeting length'});
    await duration.click();
    await menu.getByRole('option', {name: ar ? '30 دقيقة' : '30 minutes', exact: true}).click();
    await expect(menu).toHaveCount(0);
    const next = dialog.getByRole('button', {name: ar ? 'متابعة' : 'Continue', exact: true});
    await next.click();
    await expect(current).toContainText(ar ? 'الموعد' : 'Time');
    await expect(dialog.locator('.mc-booking-stage')).toHaveCSS('animation-name', ar ? 'mc-booking-enter' : 'none');
    await dialog.getByRole('radio').first().check();
    await next.click();
    await expect(current).toContainText(ar ? 'البيانات' : 'Details');
    const name = dialog.getByRole('textbox', {name: ar ? 'الاسم الكامل' : 'Full name'});
    await name.fill('Booking Test');
    await dialog.getByRole('button', {name: ar ? 'إغلاق المحادثة' : 'Close chat'}).first().click();
    await launcher.click();
    await expect(name).toHaveValue('Booking Test');
    await dialog.getByRole('textbox', {name: ar ? 'المسمى الوظيفي' : 'Job title'}).fill('Manager');
    await dialog.getByRole('textbox', {name: ar ? 'اسم الشركة' : 'Company name'}).fill('Fixture Studio');
    await dialog.getByRole('textbox', {name: ar ? 'البريد الإلكتروني' : 'Email address'}).fill('booker@example.invalid');
    await dialog.getByRole('textbox', {name: ar ? 'رقم الهاتف' : 'Phone number'}).fill('+201000000000');
    await dialog.getByRole('switch').click();
    const review = dialog.getByRole('button', {name: ar ? 'مراجعة الموعد' : 'Review appointment', exact: true});
    await review.click();
    await expect(current).toContainText(ar ? 'المراجعة' : 'Review');
    expect(attempts).toHaveLength(0);
    expect(await dialog.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    await test.info().attach('booking-review', {body: await dialog.screenshot({animations: 'disabled'}), contentType: 'image/png'});
    const confirm = dialog.getByRole('button', {name: ar ? 'تأكيد الموعد' : 'Confirm appointment', exact: true});
    await confirm.evaluate(element => { (element as HTMLButtonElement).click(); (element as HTMLButtonElement).click(); });
    if (ar) {
      const retry = dialog.getByRole('button', {name: 'تحقّق من الطلب تاني'});
      await expect(retry).toBeVisible();
      expect(attempts).toHaveLength(1);
      await retry.click();
    } else {
      await expect(dialog.getByRole('alert')).toContainText('The appointment or available time changed');
      await dialog.getByRole('radio').first().check();
      await next.click();
      await expect(name).toHaveValue('Booking Test');
      await review.click();
      await confirm.click();
    }
    await expect(dialog.getByText(appointment.reference)).toBeVisible();
    await expect(current).toContainText(ar ? 'التأكيد' : 'Saved');
    await expect(dialog.getByText(ar ? /رسالة التأكيد قيد الإرسال/ : /confirmation email is queued/)).toBeVisible();
    const manageUrl = new URL(`/${locale}/booking/manage#id=${bookingId}&token=${token}`, page.url()).href;
    await expect(dialog.getByRole('link', {name: ar ? 'افتح صفحة موعدي' : 'Open my appointment'})).toHaveAttribute('href', manageUrl);
    expect(attempts).toHaveLength(2);
    expect(attempts[0]).toMatchObject({locale, startsAt: first.startsAt, email: 'booker@example.invalid', consent: true});
    if (ar) expect(attempts[1]).toEqual(attempts[0]);
    else {
      expect(attempts[1]?.idempotencyKey).not.toBe(attempts[0]?.idempotencyKey);
      expect(attempts[1]?.startsAt).toBe(alternative.startsAt);
    }
    expect(chatCalls).toBe(0);
    await composer.fill(ar ? 'حجزي اتأكد؟' : 'Is my appointment confirmed?');
    await composer.press('Enter');
    await expect(dialog.getByText(ar ? /حالة حجزك.*مؤكد/ : /Your appointment.*Confirmed/)).toBeVisible();
    await composer.fill(ar ? 'اشرح الهوية البصرية' : 'How does branding work?');
    await composer.press('Enter');
    await expect(dialog.getByRole('button', {name: ar ? 'جرّب تاني' : 'Try again'})).toBeVisible();
    expect(chatCalls).toBe(1);
  });
}
