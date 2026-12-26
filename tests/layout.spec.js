import { test, expect } from '@playwright/test';

async function tapOrClick(locator) {
    if (test.info().project.use.hasTouch) await locator.tap();
    else await locator.click();
}

async function openPlaceSwitcher(page) {
    const mobileBtn = page.locator('.mobile-loc-change');
    const trigger = (await mobileBtn.isVisible()) ? mobileBtn : page.locator('.header-loc-pill');
    await tapOrClick(trigger);
    const dialog = page.getByRole('dialog', { name: /Your town/i });
    await expect(dialog).toBeVisible();
    return dialog;
}

// The sky sits behind the header and must reach the very top of the page.
for (const path of ['/', '/guidelines', '/reminders', '/find-zone']) {
    test(`the sky reaches the top of ${path}`, async ({ page }) => {
        await page.goto(path);
        const top = await page.locator('.hero-sky').evaluate((el) => el.getBoundingClientRect().top);
        expect(top).toBeLessThanOrEqual(0);
    });
}

test('no retired announcement banner renders on any route', async ({ page }) => {
    for (const path of ['/', '/guidelines', '/reminders', '/find-zone']) {
        await page.goto(path);
        await expect(page.locator('.site-banner')).toHaveCount(0);
    }
});

test('a link opens the next page at the top', async ({ page, context, baseURL }) => {
    await context.addCookies([
        { name: 'recycling_town', value: 'maplewood', url: baseURL },
        { name: 'recycling_zone', value: 'Monday', url: baseURL },
    ]);
    await page.goto('/');
    // Expand schedule so the page is tall enough to scroll down before clicking a footer/nav link.
    await tapOrClick(page.locator('.upcoming-toggle'));
    await page.evaluate(() => window.scrollTo(0, 500));
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(200);
    const cta = page.locator('.schedule-cal-nudge a');
    await cta.scrollIntoViewIfNeeded();
    await tapOrClick(cta);
    await expect(page).toHaveURL(/\/reminders$/);
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test('back returns to where you were', async ({ page }) => {
    await page.goto('/guidelines');
    const footer = page.locator('.site-footer');
    await footer.scrollIntoViewIfNeeded();
    const before = await page.evaluate(() => scrollY);
    expect(before).toBeGreaterThan(200);
    // Trigger SPA navigation without scrolling the top link into view first so Chrome saves the scrolled position.
    await page.locator('.sub-lede a').evaluate((el) => el.click());
    await expect(page).toHaveURL(/\/$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/guidelines$/);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before - 50);
});

// Switching to Zone 5 & 6 (Wednesday) must not shift the schedule card or cause horizontal overflow,
// even in longer months like September.
test('switching to Wednesday does not shift the schedule layout', async ({ page, context, baseURL }) => {
    await page.clock.setFixedTime(new Date('2027-09-10T10:00:00'));
    await context.addCookies([
        { name: 'recycling_town', value: 'maplewood', url: baseURL },
        { name: 'recycling_zone', value: 'Monday', url: baseURL },
    ]);
    await page.goto('/');

    const cardHeights = [];
    const dateHeights = [];
    const zones = [
        { day: 'Monday', label: 'Zone 1 & 2' },
        { day: 'Tuesday', label: 'Zone 3 & 4' },
        { day: 'Wednesday', label: 'Zone 5 & 6' },
    ];
    for (const { day, label } of zones) {
        const dialog = await openPlaceSwitcher(page);
        await tapOrClick(dialog.getByRole('button', { name: new RegExp(label) }));
        await expect(page.locator('.next-date')).toContainText(day);
        cardHeights.push(Math.round(await page.locator('.next-pickup').evaluate((el) => el.getBoundingClientRect().height)));
        dateHeights.push(Math.round(await page.locator('.next-date').evaluate((el) => el.getBoundingClientRect().height)));
    }
    expect(new Set(cardHeights).size).toBe(1);
    expect(new Set(dateHeights).size).toBe(1);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
});

test('reminders download buttons fit above the fold on desktop and mobile', async ({ page, context, baseURL }) => {
    await context.addCookies([
        { name: 'recycling_town', value: 'maplewood', url: baseURL },
        { name: 'recycling_zone', value: 'Monday', url: baseURL },
    ]);
    await page.goto('/reminders');
    const viewportH = page.viewportSize().height;
    const dlBottom = await page.locator('.download-buttons').evaluate((el) => el.getBoundingClientRect().bottom);
    expect(dlBottom).toBeLessThanOrEqual(viewportH);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
});

test('find-zone map and 5-zone color key fit above the fold', async ({ page }) => {
    await page.goto('/find-zone');
    await expect(page.locator('.zone-map .leaflet-container')).toBeVisible();
    await expect(page.locator('.zone-key-item')).toHaveCount(5);
    const viewportH = page.viewportSize().height;
    const keyBottom = await page.locator('.zone-key').evaluate((el) => el.getBoundingClientRect().bottom);
    expect(keyBottom).toBeLessThanOrEqual(viewportH);
});

test('reminders preview modal fits without horizontal clipping', async ({ page, context, baseURL }) => {
    await context.addCookies([
        { name: 'recycling_town', value: 'maplewood', url: baseURL },
        { name: 'recycling_zone', value: 'Monday', url: baseURL },
    ]);
    await page.goto('/reminders');
    const btn = page.getByRole('button', { name: /Preview all \d+ reminders first/ });
    await tapOrClick(btn);
    await expect(page.getByRole('dialog')).toBeVisible();
    const clipped = await page.locator('.table-container').evaluate((el) => el.scrollWidth > el.clientWidth + 1);
    expect(clipped).toBe(false);
});

test('touch icon and web manifest are wired and load', async ({ page }) => {
    await page.goto('/');
    const touchHref = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
    const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href');
    expect(touchHref).toBe('/apple-touch-icon.png');
    expect(manifestHref).toBe('/manifest.webmanifest');
    const iconRes = await page.request.get(touchHref);
    expect(iconRes.ok()).toBe(true);
    expect(iconRes.headers()['content-type']).toContain('image/png');
    const manifestRes = await page.request.get(manifestHref);
    expect(manifestRes.ok()).toBe(true);
    const manifest = await manifestRes.json();
    expect(manifest.icons.length).toBeGreaterThanOrEqual(2);
    for (const icon of manifest.icons) {
        const r = await page.request.get(icon.src);
        expect(r.ok()).toBe(true);
    }
});

test('open graph image meta tag and asset are wired and load', async ({ page }) => {
    await page.goto('/');
    const ogImage = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(ogImage).toBe('https://somarecycling.com/og-image.png');
    const ogRes = await page.request.get('/og-image.png');
    expect(ogRes.ok()).toBe(true);
    expect(ogRes.headers()['content-type']).toContain('image/png');
});
