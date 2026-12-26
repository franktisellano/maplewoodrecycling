import { test, expect } from '@playwright/test';

// The sky sits behind the header and must reach the very top of the page; when it fell short,
// phones showed a band of plain paper above it (the header wraps to two lines there).
for (const path of ['/', '/guidelines', '/reminders', '/find-zone']) {
    test(`the sky reaches the top of ${path}`, async ({ page }) => {
        await page.goto(path);
        const bannerBottom = await page.locator('.site-banner').evaluateAll(els =>
            els.length ? els[0].getBoundingClientRect().bottom : 0);
        const top = await page.locator('.hero-sky').evaluate(el => el.getBoundingClientRect().top);
        expect(top).toBeLessThanOrEqual(bannerBottom);
    });
}

test('a link opens the next page at the top', async ({ page }) => {
    await page.goto('/');
    const cta = page.getByRole('link', { name: 'Set up reminders' });
    await cta.scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(200);
    if (test.info().project.use.hasTouch) await cta.tap();
    else await cta.click();
    await expect(page).toHaveURL(/\/reminders$/);
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test('back returns to where you were', async ({ page }) => {
    await page.goto('/');
    const cta = page.getByRole('link', { name: 'Set up reminders' });
    await cta.scrollIntoViewIfNeeded();
    const before = await page.evaluate(() => scrollY);
    await cta.click();
    await expect(page).toHaveURL(/\/reminders$/);
    await page.goBack();
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before - 50);
});

// Switching to Zone 5 & 6 (Wednesday) must not shift the layout or widen its zone button,
// even in longer months like September or December.
test('switching to Wednesday does not shift the schedule layout', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-09-10T10:00:00'));
    await page.goto('/');

    const widths = await page.locator('.zone-picker .choice').evaluateAll(els =>
        els.map(el => Math.round(el.getBoundingClientRect().width)));
    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1);

    const cardHeights = [];
    const dateHeights = [];
    for (const day of ['Monday', 'Tuesday', 'Wednesday']) {
        const card = page.locator(`.zone-picker input[value="${day}"]`).locator('xpath=..');
        if (test.info().project.use.hasTouch) await card.tap();
        else await card.click();
        await expect(page.locator('.next-date')).toContainText(day);
        cardHeights.push(Math.round(await page.locator('.next-pickup').evaluate(el => el.getBoundingClientRect().height)));
        dateHeights.push(Math.round(await page.locator('.next-date').evaluate(el => el.getBoundingClientRect().height)));
    }
    expect(new Set(cardHeights).size).toBe(1);
    expect(new Set(dateHeights).size).toBe(1);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
});

test('reminders preview modal fits without horizontal clipping', async ({ page }) => {
    await page.goto('/reminders');
    const btn = page.getByRole('button', { name: 'Preview the reminders first' });
    if (test.info().project.use.hasTouch) await btn.tap();
    else await btn.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    const clipped = await page.locator('.table-container').evaluate(el => el.scrollWidth > el.clientWidth + 1);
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
    expect(ogImage).toBe('https://maplewoodrecycling.com/og-image.png');
    for (const asset of ['/og-image.png', '/og-image-soma.png']) {
        const ogRes = await page.request.get(asset);
        expect(ogRes.ok(), asset).toBe(true);
        expect(ogRes.headers()['content-type']).toContain('image/png');
    }
});
