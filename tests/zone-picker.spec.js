import { test, expect } from '@playwright/test';

async function tapOrClick(locator) {
    if (test.info().project.use.hasTouch) await locator.tap();
    else await locator.click();
}

async function switchZone(page, label) {
    const mobileBtn = page.locator('.mobile-loc-change');
    const trigger = (await mobileBtn.isVisible()) ? mobileBtn : page.locator('.header-loc-pill');
    await tapOrClick(trigger);
    const dialog = page.getByRole('dialog', { name: /Your town/i });
    await expect(dialog).toBeVisible();
    await tapOrClick(dialog.getByRole('button', { name: new RegExp(label) }));
    await expect(dialog).toBeHidden();
}

const ZONES = [
    { day: 'Tuesday', label: 'Zone 3 & 4', short: 'Tue', nightBefore: 'Monday Night' },
    { day: 'Wednesday', label: 'Zone 5 & 6', short: 'Wed', nightBefore: 'Tuesday Night' },
    { day: 'Monday', label: 'Zone 1 & 2', short: 'Mon', nightBefore: 'Sunday Night' },
];

// A fixed day early in the year, so there is always a full schedule ahead.
test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-03-04T10:00:00'));
});

test.describe('first-run guided flow (no cookies)', () => {
    test('guides town -> zone without premature cookies and saves on Step 2', async ({ page, context }) => {
        await page.goto('/');

        // Step 1: town chooser visible, no guessed schedule card, footer lists both towns
        await expect(page.locator('.setup-card')).toBeVisible();
        await expect(page.locator('h1')).toHaveText('Which town do you live in?');
        await expect(page.locator('.next-pickup')).toHaveCount(0);
        await expect(page.locator('.site-footer')).toContainText('Maplewood & South Orange DPW schedules');
        await expect(page.locator('.header-loc-pill')).toHaveCount(0);
        await expect(page.locator('.mobile-loc-bar')).toHaveCount(0);

        // Tap South Orange -> transitions to Step 2 WITHOUT writing cookies yet
        await tapOrClick(page.getByRole('button', { name: /South Orange/ }));
        await expect(page.locator('h1')).toHaveText('Which South Orange zone are you in?');
        let cookies = await context.cookies();
        expect(cookies.find((c) => c.name === 'recycling_town')).toBeUndefined();
        expect(cookies.find((c) => c.name === 'recycling_zone')).toBeUndefined();

        // Change town goes back to Step 1
        await tapOrClick(page.getByRole('button', { name: /Change town/ }));
        await expect(page.locator('h1')).toHaveText('Which town do you live in?');

        // Pick Maplewood -> Zone 5 & 6 (Wednesdays) -> saves cookies and reveals Direction B schedule
        await tapOrClick(page.getByRole('button', { name: /Maplewood/ }));
        await expect(page.locator('h1')).toHaveText('Which Maplewood zone are you in?');
        await tapOrClick(page.getByRole('button', { name: /Zone 5 & 6/ }));

        await expect(page.locator('.setup-card')).toHaveCount(0);
        await expect(page.locator('.next-pickup')).toBeVisible();
        await expect(page.locator('.next-date')).toContainText('Wednesday');
        await expect(page.locator('.site-footer')).toContainText('Maplewood DPW schedule');

        cookies = await context.cookies();
        expect(cookies.find((c) => c.name === 'recycling_town')?.value).toBe('maplewood');
        expect(cookies.find((c) => c.name === 'recycling_zone')?.value).toBe('Wednesday');

        // Reload goes straight to saved schedule (zero onboarding)
        await page.reload();
        await expect(page.locator('.setup-card')).toHaveCount(0);
        await expect(page.locator('.next-date')).toContainText('Wednesday');
    });
});

test.describe('returning schedule & PlaceSwitcher', () => {
    test('choosing a zone via PlaceSwitcher switches the schedule to that weekday', async ({ page, context, baseURL }) => {
        await context.addCookies([
            { name: 'recycling_town', value: 'maplewood', url: baseURL },
            { name: 'recycling_zone', value: 'Monday', url: baseURL },
        ]);
        await page.goto('/');

        for (const { day, label, short } of ZONES) {
            await switchZone(page, label);
            await expect(page.locator('.next-date')).toContainText(day);
            const dates = await page.locator('.weeks .week-date').allTextContents();
            expect(dates.filter((d) => d.startsWith(short)).length).toBeGreaterThanOrEqual(dates.length - 1);
        }
    });

    test('the chosen zone is remembered on reload and on Reminders', async ({ page, context, baseURL }) => {
        await context.addCookies([
            { name: 'recycling_town', value: 'maplewood', url: baseURL },
            { name: 'recycling_zone', value: 'Monday', url: baseURL },
        ]);
        await page.goto('/');
        await switchZone(page, 'Zone 5 & 6');
        await page.reload();
        await expect(page.locator('.next-date')).toContainText('Wednesday');
        await tapOrClick(page.getByRole('link', { name: 'Reminders' }).first());
        await expect(page.locator('.zone-picker input[value="Wednesday"]')).toBeChecked();
    });
});

test('reminders page follows the chosen zone', async ({ page }) => {
    await page.goto('/reminders');
    for (const { day, nightBefore } of ZONES) {
        const input = page.locator(`.zone-picker input[value="${day}"]`);
        await tapOrClick(input.locator('xpath=..'));
        await expect(input).toBeChecked();
        await expect(page.getByText(nightBefore)).toBeVisible();
    }
});

test('find-zone loads map, permanent labels, 5-zone color key preview, and returns to /reminders', async ({ page }) => {
    await page.goto('/reminders');
    await tapOrClick(page.locator('.rem-find-link'));
    await expect(page).toHaveURL(/\/find-zone\?returnTo=(?:\/|%2F)reminders$/);
    await expect(page.locator('.zone-map .leaflet-container')).toBeVisible();
    await expect(page.locator('.zone-map-label')).toHaveCount(6);
    await expect(page.locator('.zone-key-item')).toHaveCount(5);

    // Tapping a color key item previews the zone without overwriting cookies until saved.
    await tapOrClick(page.getByRole('button', { name: 'Fri · East Side' }));
    await expect(page.locator('.fz-preview-bar')).toContainText('South Orange · East Side');
    await expect(page.locator('.fz-result')).toHaveCount(0);

    // Confirming save stores the zone and prioritizes Back to reminders ->
    await tapOrClick(page.getByRole('button', { name: 'Save as my zone' }));
    const backLink = page.getByRole('link', { name: /Back to reminders/ });
    await expect(backLink).toBeVisible();
    await tapOrClick(backLink);
    await expect(page).toHaveURL(/\/reminders$/);
    await expect(page.locator('.zone-picker input[value="Friday"]')).toBeChecked();
});

test('reminders disables downloads when time input is cleared', async ({ page, context, baseURL }) => {
    await context.addCookies([
        { name: 'recycling_town', value: 'maplewood', url: baseURL },
        { name: 'recycling_zone', value: 'Monday', url: baseURL },
    ]);
    await page.goto('/reminders');
    await expect(page.getByRole('button', { name: /Google Calendar/ })).toBeEnabled();
    await page.fill('#reminder-time', '');
    await expect(page.getByRole('button', { name: /Google Calendar/ })).toBeDisabled();
    await expect(page.getByRole('button', { name: /Apple Calendar/ })).toBeDisabled();
});
