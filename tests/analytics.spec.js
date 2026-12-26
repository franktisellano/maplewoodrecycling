import { test, expect } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const DIST_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.woff2': 'font/woff2',
    '.json': 'application/json; charset=utf-8',
    '.webmanifest': 'application/manifest+json; charset=utf-8',
};

function decodePostHogBody(request) {
    const rawBuffer = request.postDataBuffer();
    if (!rawBuffer || rawBuffer.length === 0) return [];

    const url = new URL(request.url());
    const contentType = request.headers()['content-type'] || '';
    const compression = url.searchParams.get('compression');

    let text;
    if (compression === 'gzip-js' || (rawBuffer[0] === 0x1f && rawBuffer[1] === 0x8b)) {
        text = zlib.gunzipSync(rawBuffer).toString('utf8');
    } else {
        text = rawBuffer.toString('utf8');
    }

    if (contentType.includes('application/x-www-form-urlencoded') || text.startsWith('data=')) {
        const params = new URLSearchParams(text);
        const data = params.get('data');
        if (!data) return [];
        const decoded = compression === 'base64' || !data.trim().startsWith('{') && !data.trim().startsWith('[')
            ? Buffer.from(data, 'base64').toString('utf8')
            : data;
        const parsed = JSON.parse(decoded);
        return Array.isArray(parsed) ? parsed : [parsed];
    }

    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) return parsed;
    if (parsed && Array.isArray(parsed.batch)) return parsed.batch;
    return [parsed];
}

// Use a standard browser UA so PostHog's built-in HeadlessChrome bot filter doesn't drop test events.
test.use({
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
});

async function interceptPostHog(page) {
    const events = [];

    await page.addInitScript(() => {
        Object.defineProperty(navigator, 'webdriver', { get: () => false });
        Object.defineProperty(navigator, 'userAgentData', { get: () => undefined });
    });

    await page.route('https://us-assets.i.posthog.com/**', async (route) => {
        await route.fulfill({ status: 404, contentType: 'text/plain', body: '' });
    });

    await page.route('https://us.i.posthog.com/**', async (route) => {
        const request = route.request();
        const url = new URL(request.url());

        if (url.pathname.startsWith('/array/') || url.pathname.startsWith('/flags') || url.pathname.startsWith('/decide')) {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({ supportedCompression: [], featureFlags: {} }),
            });
            return;
        }

        if (request.method() === 'POST') {
            try {
                const decoded = decodePostHogBody(request);
                for (const item of decoded) {
                    if (item && item.event) events.push(item);
                }
            } catch (err) {
                console.warn('Could not decode PostHog payload:', err);
            }
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({ status: 1 }),
            });
            return;
        }

        await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    });

    const waitForEvent = async (predicate, timeout = 8000) => {
        let matched = null;
        await expect.poll(() => {
            matched = events.find(predicate) || null;
            return Boolean(matched);
        }, { timeout, intervals: [150, 250, 400] }).toBe(true);
        return matched;
    };

    return { events, waitForEvent };
}

async function tapOrClick(locator) {
    if (test.info().project.use.hasTouch) await locator.tap();
    else await locator.click();
}

async function pickTown(page, name) {
    const btn = page.getByRole('button', { name, exact: true });
    await tapOrClick(btn);
    await expect(btn).toHaveAttribute('aria-pressed', 'true');
}

async function chooseZone(page, day) {
    const input = page.locator(`.zone-picker input[value="${day}"]`);
    const card = input.locator('xpath=..');
    await tapOrClick(card);
    await expect(input).toBeChecked();
}

test('default visit keeps town as none while marking default source', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-03-04T10:00:00'));
    const ph = await interceptPostHog(page);

    await page.goto('/');

    const pageview = await ph.waitForEvent((e) => e.event === '$pageview' && e.properties.$pathname === '/');
    expect(pageview.properties.product).toBe('recycling');
    expect(pageview.properties.channel).toBe('dev');
    expect(pageview.properties.site_domain).toBe('localhost');
    expect(pageview.properties.hostname).toBe('localhost');
    expect(pageview.properties.town).toBe('none');
    expect(pageview.properties.zone).toBe('none');
    expect(pageview.properties.town_source).toBe('default');
    expect(pageview.properties.has_saved_zone).toBe(false);
    expect(pageview.properties.$geoip_disable).toBe(true);
});

test('saved Maplewood and South Orange cookies report accurate town, zone, and source', async ({ page, context, baseURL }) => {
    await page.clock.setFixedTime(new Date('2027-03-04T10:00:00'));
    const ph = await interceptPostHog(page);

    await context.addCookies([
        { name: 'recycling_town', value: 'maplewood', url: baseURL },
        { name: 'recycling_zone', value: 'Tuesday', url: baseURL },
    ]);
    await page.goto('/');
    const mwPageview = await ph.waitForEvent((e) => e.event === '$pageview' && e.properties.town === 'maplewood');
    expect(mwPageview.properties.zone).toBe('Tuesday');
    expect(mwPageview.properties.town_source).toBe('saved');
    expect(mwPageview.properties.has_saved_zone).toBe(true);

    ph.events.length = 0;
    await context.clearCookies();
    await context.addCookies([
        { name: 'recycling_town', value: 'south-orange', url: baseURL },
        { name: 'recycling_zone', value: 'Friday', url: baseURL },
    ]);
    await page.goto('/guidelines');
    const soPageview = await ph.waitForEvent((e) => e.event === '$pageview' && e.properties.$pathname === '/guidelines');
    expect(soPageview.properties.town).toBe('south-orange');
    expect(soPageview.properties.zone).toBe('Friday');
    expect(soPageview.properties.town_source).toBe('saved');
    expect(soPageview.properties.has_saved_zone).toBe(true);

    // Clearing cookies must override any previously persisted PostHog super properties in localStorage.
    ph.events.length = 0;
    await context.clearCookies();
    await page.goto('/');
    const clearedPageview = await ph.waitForEvent((e) => e.event === '$pageview' && e.properties.$pathname === '/');
    expect(clearedPageview.properties.town).toBe('none');
    expect(clearedPageview.properties.zone).toBe('none');
    expect(clearedPageview.properties.town_source).toBe('default');
    expect(clearedPageview.properties.has_saved_zone).toBe(false);
});

test('legacy zone cookie resolves town while corrupted or mismatched cookies do not inflate counts', async ({ page, context, baseURL }) => {
    await page.clock.setFixedTime(new Date('2027-03-04T10:00:00'));
    const ph = await interceptPostHog(page);

    await context.addCookies([
        { name: 'recycling_zone', value: 'Wednesday', url: baseURL },
    ]);
    await page.goto('/');
    const legacy = await ph.waitForEvent((e) => e.event === '$pageview');
    expect(legacy.properties.town).toBe('maplewood');
    expect(legacy.properties.zone).toBe('Wednesday');
    expect(legacy.properties.town_source).toBe('saved');
    expect(legacy.properties.has_saved_zone).toBe(true);

    ph.events.length = 0;
    await context.clearCookies();
    await context.addCookies([
        { name: 'recycling_zone', value: 'Sunday', url: baseURL },
    ]);
    await page.goto('/');
    const corrupted = await ph.waitForEvent((e) => e.event === '$pageview');
    expect(corrupted.properties.town).toBe('none');
    expect(corrupted.properties.zone).toBe('none');
    expect(corrupted.properties.town_source).toBe('default');
    expect(corrupted.properties.has_saved_zone).toBe(false);

    ph.events.length = 0;
    await context.clearCookies();
    await context.addCookies([
        { name: 'recycling_town', value: 'south-orange', url: baseURL },
        { name: 'recycling_zone', value: 'Monday', url: baseURL },
    ]);
    await page.goto('/');
    const mismatched = await ph.waitForEvent((e) => e.event === '$pageview');
    expect(mismatched.properties.town).toBe('south-orange');
    expect(mismatched.properties.zone).toBe('none');
    expect(mismatched.properties.town_source).toBe('saved');
    expect(mismatched.properties.has_saved_zone).toBe(false);
});

test('switching towns immediately updates super properties across SPA navigation', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-03-04T10:00:00'));
    const ph = await interceptPostHog(page);

    await page.goto('/');
    await ph.waitForEvent((e) => e.event === '$pageview' && e.properties.$pathname === '/');

    await pickTown(page, 'South Orange');
    const townSet = await ph.waitForEvent((e) => e.event === 'town set');
    expect(townSet.properties.town).toBe('south-orange');
    expect(townSet.properties.zone).toBe('Thursday');
    expect(townSet.properties.previous_town).toBe('none');
    expect(townSet.properties.town_source).toBe('saved');
    expect(townSet.properties.has_saved_zone).toBe(true);

    // Clicking the already-saved active town should not emit a duplicate event.
    await pickTown(page, 'South Orange');
    await chooseZone(page, 'Friday');
    const zoneSet = await ph.waitForEvent((e) => e.event === 'zone set');
    expect(zoneSet.properties.town).toBe('south-orange');
    expect(zoneSet.properties.zone).toBe('Friday');
    expect(zoneSet.properties.previous_town).toBe('south-orange');
    expect(zoneSet.properties.previous_zone).toBe('Thursday');

    await tapOrClick(page.getByRole('link', { name: 'Guidelines' }).first());
    const guidelinesPv = await ph.waitForEvent((e) => e.event === '$pageview' && e.properties.$pathname === '/guidelines');
    expect(guidelinesPv.properties.town).toBe('south-orange');
    expect(guidelinesPv.properties.zone).toBe('Friday');
    expect(guidelinesPv.properties.town_source).toBe('saved');
    expect(guidelinesPv.properties.has_saved_zone).toBe(true);

    await tapOrClick(page.getByRole('link', { name: 'Reminders' }).first());
    const remindersPv = await ph.waitForEvent((e) => e.event === '$pageview' && e.properties.$pathname === '/reminders');
    expect(remindersPv.properties.town).toBe('south-orange');
    expect(remindersPv.properties.zone).toBe('Friday');

    expect(ph.events.filter((e) => e.event === 'town set')).toHaveLength(1);
});

test('find-zone reports accurate town/zone for South Orange and Maplewood without leaking addresses', async ({ page }) => {
    const ph = await interceptPostHog(page);
    let nextNominatimResult = [];

    await page.route('https://nominatim.openstreetmap.org/**', async (route) => {
        await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify(nextNominatimResult),
        });
    });

    await page.goto('/find-zone');
    await ph.waitForEvent((e) => e.event === '$pageview' && e.properties.$pathname === '/find-zone');

    // South Orange East Side (Friday)
    nextNominatimResult = [{ lat: '40.745', lon: '-74.245', display_name: '123 Secret Ln, South Orange, NJ' }];
    await page.fill('#address', '123 Secret Ln');
    await tapOrClick(page.getByRole('button', { name: 'Search' }));

    const soFound = await ph.waitForEvent((e) => e.event === 'zone found' && e.properties.town === 'south-orange');
    expect(soFound.properties.how).toBe('address');
    expect(soFound.properties.zone).toBe('Friday');
    expect(soFound.properties.town_source).toBe('saved');
    expect(soFound.properties.has_saved_zone).toBe(true);
    expect(JSON.stringify(soFound)).not.toContain('Secret Ln');

    // Subsequent SPA navigation keeps South Orange Friday immediately synced.
    await tapOrClick(page.getByRole('link', { name: /See your schedule/ }));
    const homePv = await ph.waitForEvent((e) => e.event === '$pageview' && e.properties.$pathname === '/');
    expect(homePv.properties.town).toBe('south-orange');
    expect(homePv.properties.zone).toBe('Friday');
    expect(homePv.properties.town_source).toBe('saved');
    expect(homePv.properties.has_saved_zone).toBe(true);

    // Maplewood Zone 1 & 2 (Monday)
    await page.goto('/find-zone');
    nextNominatimResult = [{ lat: '40.722', lon: '-74.260', display_name: '456 Private Rd, Maplewood, NJ' }];
    await page.fill('#address', '456 Private Rd');
    await tapOrClick(page.getByRole('button', { name: 'Search' }));

    const mwFound = await ph.waitForEvent((e) => e.event === 'zone found' && e.properties.town === 'maplewood');
    expect(mwFound.properties.how).toBe('address');
    expect(mwFound.properties.zone).toBe('Monday');
    expect(mwFound.properties.town_source).toBe('saved');
    expect(mwFound.properties.has_saved_zone).toBe(true);
    expect(JSON.stringify(mwFound)).not.toContain('Private Rd');

    // Outside known zones
    nextNominatimResult = [{ lat: '40.800', lon: '-74.100', display_name: '999 Far Ave, Newark, NJ' }];
    await page.fill('#address', '999 Far Ave');
    await tapOrClick(page.getByRole('button', { name: 'Search' }));

    const outside = await ph.waitForEvent((e) => e.event === 'zone not found' && e.properties.reason === 'outside zones');
    expect(JSON.stringify(outside)).not.toContain('Far Ave');

    // No address match
    nextNominatimResult = [];
    await page.fill('#address', '000 Nowhere St');
    await tapOrClick(page.getByRole('button', { name: 'Search' }));

    const noMatch = await ph.waitForEvent((e) => e.event === 'zone not found' && e.properties.reason === 'no address');
    expect(JSON.stringify(noMatch)).not.toContain('Nowhere St');
});

test('calendar downloads distinguish default vs saved town and report kind, reminder, and year', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-03-04T10:00:00'));
    const ph = await interceptPostHog(page);

    // Brand-new visitor downloads default Maplewood Google Calendar without saving a town cookie.
    await page.goto('/reminders');
    const googleDownloadPromise = page.waitForEvent('download');
    await tapOrClick(page.getByRole('button', { name: /Google Calendar/ }));
    await googleDownloadPromise;

    const googleEvent = await ph.waitForEvent((e) => e.event === 'calendar added' && e.properties.kind === 'google');
    expect(googleEvent.properties.town).toBe('maplewood');
    expect(googleEvent.properties.zone).toBe('Monday');
    expect(googleEvent.properties.reminder).toBe('night');
    expect(googleEvent.properties.year).toBe(2027);
    expect(googleEvent.properties.town_source).toBe('default');
    expect(googleEvent.properties.has_saved_zone).toBe(false);

    // Subsequent pageview still reflects unsaved state (not polluted by default download).
    await tapOrClick(page.getByRole('link', { name: 'Guidelines' }).first());
    const unsavedPv = await ph.waitForEvent((e) => e.event === '$pageview' && e.properties.$pathname === '/guidelines');
    expect(unsavedPv.properties.town).toBe('none');
    expect(unsavedPv.properties.town_source).toBe('default');
    expect(unsavedPv.properties.has_saved_zone).toBe(false);

    // Saved South Orange East Side visitor switches to morning, previews, and downloads Apple Calendar.
    await tapOrClick(page.getByRole('link', { name: 'Reminders' }).first());
    await pickTown(page, 'South Orange');
    await chooseZone(page, 'Friday');
    await tapOrClick(page.locator('input[name="reminder-timing"][value="morning"]').locator('xpath=..'));

    await tapOrClick(page.getByRole('button', { name: 'Preview the reminders first' }));
    const previewEvent = await ph.waitForEvent((e) => e.event === 'reminders previewed');
    expect(previewEvent.properties.town).toBe('south-orange');
    expect(previewEvent.properties.zone).toBe('Friday');
    expect(previewEvent.properties.reminder).toBe('morning');
    expect(previewEvent.properties.town_source).toBe('saved');
    expect(previewEvent.properties.has_saved_zone).toBe(true);
    await tapOrClick(page.getByRole('dialog').getByRole('button', { name: 'Close' }));

    const appleDownloadPromise = page.waitForEvent('download');
    await tapOrClick(page.getByRole('button', { name: /Apple Calendar/ }));
    await appleDownloadPromise;

    const appleEvent = await ph.waitForEvent((e) => e.event === 'calendar added' && e.properties.kind === 'apple');
    expect(appleEvent.properties.town).toBe('south-orange');
    expect(appleEvent.properties.zone).toBe('Friday');
    expect(appleEvent.properties.reminder).toBe('morning');
    expect(appleEvent.properties.year).toBe(2027);
    expect(appleEvent.properties.town_source).toBe('saved');
    expect(appleEvent.properties.has_saved_zone).toBe(true);
});

test('banner dismissal, schedule expansion, and DPW link clicks are tracked cleanly', async ({ page, context, baseURL }) => {
    await page.clock.setFixedTime(new Date('2027-03-04T10:00:00'));
    const ph = await interceptPostHog(page);

    await context.addCookies([
        { name: 'recycling_town', value: 'south-orange', url: baseURL },
        { name: 'recycling_zone', value: 'Thursday', url: baseURL },
    ]);
    await page.goto('/');

    await tapOrClick(page.getByRole('button', { name: 'Dismiss banner' }));
    const dismissed = await ph.waitForEvent((e) => e.event === 'banner dismissed');
    expect(dismissed.properties.year).toBe(2027);
    expect(dismissed.properties.town).toBe('south-orange');
    expect(dismissed.properties.zone).toBe('Thursday');

    await tapOrClick(page.getByRole('button', { name: 'Show the rest of the year' }));
    const expanded = await ph.waitForEvent((e) => e.event === 'schedule expanded');
    expect(expanded.properties.town).toBe('south-orange');
    expect(expanded.properties.zone).toBe('Thursday');
    expect(expanded.properties.town_source).toBe('saved');
    expect(expanded.properties.has_saved_zone).toBe(true);

    // Intercept popup so clicking DPW doesn't navigate away in tests.
    const popupPromise = page.waitForEvent('popup');
    await page.route('https://www.southorange.org/**', (route) => route.fulfill({ status: 200, body: 'ok' }));
    await tapOrClick(page.locator('.site-footer a').first());
    const popup = await popupPromise;
    await popup.close();

    const dpwClicked = await ph.waitForEvent((e) => e.event === 'dpw link clicked');
    expect(dpwClicked.properties.town).toBe('south-orange');
    expect(dpwClicked.properties.zone).toBe('Thursday');
    expect(dpwClicked.properties.town_source).toBe('saved');
    expect(dpwClicked.properties.has_saved_zone).toBe(true);
});

const DOMAIN_CASES = [
    { origin: 'https://somarecycling.com', channel: 'prod', siteDomain: 'somarecycling.com', hostname: 'somarecycling.com' },
    { origin: 'https://www.somarecycling.com', channel: 'prod', siteDomain: 'somarecycling.com', hostname: 'www.somarecycling.com' },
    { origin: 'https://maplewoodrecycling.com', channel: 'prod', siteDomain: 'maplewoodrecycling.com', hostname: 'maplewoodrecycling.com' },
    { origin: 'https://www.maplewoodrecycling.com', channel: 'prod', siteDomain: 'maplewoodrecycling.com', hostname: 'www.maplewoodrecycling.com' },
    { origin: 'https://deploy-preview-42--soma-recycling.netlify.app', channel: 'preview', siteDomain: 'deploy-preview-42--soma-recycling.netlify.app', hostname: 'deploy-preview-42--soma-recycling.netlify.app' },
];

for (const { origin, channel, siteDomain, hostname } of DOMAIN_CASES) {
    test(`channel and site_domain classify ${hostname} as ${channel}`, async ({ page }) => {
        const ph = await interceptPostHog(page);

        await page.route(`${origin}/**`, async (route) => {
            const url = new URL(route.request().url());
            const relative = url.pathname === '/' ? 'index.html' : url.pathname.replace(/^\/+/, '');
            const filePath = path.join(DIST_DIR, relative);
            try {
                const body = await fs.readFile(filePath);
                const ext = path.extname(filePath);
                await route.fulfill({
                    status: 200,
                    contentType: MIME_TYPES[ext] || 'application/octet-stream',
                    body,
                });
            } catch {
                const fallback = await fs.readFile(path.join(DIST_DIR, 'index.html'));
                await route.fulfill({
                    status: 200,
                    contentType: 'text/html; charset=utf-8',
                    body: fallback,
                });
            }
        });

        await page.goto(`${origin}/`);
        const pv = await ph.waitForEvent((e) => e.event === '$pageview');
        expect(pv.properties.channel).toBe(channel);
        expect(pv.properties.site_domain).toBe(siteDomain);
        expect(pv.properties.hostname).toBe(hostname);
        expect(pv.properties.product).toBe('recycling');
        expect(pv.properties.$geoip_disable).toBe(true);
    });
}

test('in-session town selection persists in PostHog super properties when cookies are blocked', async ({ page }) => {
    await page.addInitScript(() => {
        Object.defineProperty(document, 'cookie', {
            get: () => '',
            set: () => {},
            configurable: true,
        });
    });
    const ph = await interceptPostHog(page);

    await page.goto('/');
    await ph.waitForEvent((e) => e.event === '$pageview' && e.properties.$pathname === '/');

    await pickTown(page, 'South Orange');
    const townSet = await ph.waitForEvent((e) => e.event === 'town set');
    expect(townSet.properties.town).toBe('south-orange');
    expect(townSet.properties.zone).toBe('Thursday');
    expect(townSet.properties.town_source).toBe('saved');
    expect(townSet.properties.has_saved_zone).toBe(true);

    // Subsequent events that rely on super properties must NOT be clobbered back to 'none'.
    await tapOrClick(page.getByRole('button', { name: 'Dismiss banner' }));
    const dismissed = await ph.waitForEvent((e) => e.event === 'banner dismissed');
    expect(dismissed.properties.town).toBe('south-orange');
    expect(dismissed.properties.zone).toBe('Thursday');
    expect(dismissed.properties.town_source).toBe('saved');
    expect(dismissed.properties.has_saved_zone).toBe(true);

    await tapOrClick(page.getByRole('link', { name: 'Guidelines' }).first());
    const pv = await ph.waitForEvent((e) => e.event === '$pageview' && e.properties.$pathname === '/guidelines');
    expect(pv.properties.town).toBe('south-orange');
    expect(pv.properties.zone).toBe('Thursday');
    expect(pv.properties.town_source).toBe('saved');
    expect(pv.properties.has_saved_zone).toBe(true);
});

test('respects Do Not Track and Global Privacy Control by sending zero events', async ({ page }) => {
    await page.addInitScript(() => {
        Object.defineProperty(navigator, 'globalPrivacyControl', { get: () => true });
    });
    const ph = await interceptPostHog(page);

    await page.goto('/');
    await pickTown(page, 'South Orange');
    await page.waitForTimeout(3600);
    expect(ph.events).toHaveLength(0);
});
