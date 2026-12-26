import { test, expect } from '@playwright/test';
import fs from 'node:fs/promises';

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

test('transitions seamlessly from final 2026 pickup into 2027', async ({ page, context, baseURL }) => {
    await page.clock.setFixedTime(new Date('2026-12-26T10:00:00'));
    await context.addCookies([
        { name: 'recycling_town', value: 'maplewood', url: baseURL },
        { name: 'recycling_zone', value: 'Monday', url: baseURL },
    ]);
    await page.goto('/');

    await expect(page.locator('h1')).toHaveText('Your schedule');

    const expected = [
        { label: 'Zone 1 & 2', firstDate: 'Monday, Dec 28', secondDate: 'Mon, Jan 4' },
        { label: 'Zone 3 & 4', firstDate: 'Tuesday, Dec 29', secondDate: 'Tue, Jan 5' },
        { label: 'Zone 5 & 6', firstDate: 'Wednesday, Dec 30', secondDate: 'Wed, Jan 6' },
    ];

    for (const { label, firstDate, secondDate } of expected) {
        await switchZone(page, label);
        await expect(page.locator('.next-date')).toContainText(firstDate);
        await expect(page.locator('.next-type')).toContainText('Fibers');
        const firstLater = page.locator('.weeks li').first();
        await expect(firstLater.locator('.week-date')).toContainText(secondDate);
        await expect(firstLater.locator('.type-name')).toContainText('Commingled');
    }

    await expect(page.getByRole('button', { name: /All of 2027/ })).toBeVisible();
});

test('early 2027 starts with Commingled', async ({ page, context, baseURL }) => {
    await page.clock.setFixedTime(new Date('2027-01-02T10:00:00'));
    await context.addCookies([
        { name: 'recycling_town', value: 'maplewood', url: baseURL },
        { name: 'recycling_zone', value: 'Monday', url: baseURL },
    ]);
    await page.goto('/');

    await expect(page.locator('h1')).toHaveText('Your schedule');
    await expect(page.locator('.next-date')).toContainText('Monday, Jan 4');
    await expect(page.locator('.next-type')).toContainText('Commingled');
});

test('Memorial Day 2027 shifts all three Maplewood zones back one day with inline delay', async ({ page, context, baseURL }) => {
    await page.clock.setFixedTime(new Date('2027-05-31T10:00:00'));
    await context.addCookies([
        { name: 'recycling_town', value: 'maplewood', url: baseURL },
        { name: 'recycling_zone', value: 'Monday', url: baseURL },
    ]);
    await page.goto('/');

    const expected = [
        { label: 'Zone 1 & 2', shiftedDate: 'Tuesday, Jun 1' },
        { label: 'Zone 3 & 4', shiftedDate: 'Wednesday, Jun 2' },
        { label: 'Zone 5 & 6', shiftedDate: 'Thursday, Jun 3' },
    ];

    for (const { label, shiftedDate } of expected) {
        await switchZone(page, label);
        await expect(page.locator('.next-date')).toContainText(shiftedDate);
        await expect(page.locator('.next-type')).toContainText('Fibers');
        await expect(page.locator('.next-pickup .next-delay')).toBeVisible();
        await expect(page.locator('.next-pickup .delay-tag')).toContainText('Memorial Day');
        await expect(page.locator('.next-pickup .next-delay-detail')).toContainText('Moved from');
    }
});

test('Labor Day 2027 shifts all three Maplewood zones back one day', async ({ page, context, baseURL }) => {
    await page.clock.setFixedTime(new Date('2027-09-05T10:00:00'));
    await context.addCookies([
        { name: 'recycling_town', value: 'maplewood', url: baseURL },
        { name: 'recycling_zone', value: 'Monday', url: baseURL },
    ]);
    await page.goto('/');

    const expected = [
        { label: 'Zone 1 & 2', shiftedDate: 'Tuesday, Sep 7' },
        { label: 'Zone 3 & 4', shiftedDate: 'Wednesday, Sep 8' },
        { label: 'Zone 5 & 6', shiftedDate: 'Thursday, Sep 9' },
    ];

    for (const { label, shiftedDate } of expected) {
        await switchZone(page, label);
        await expect(page.locator('.next-date')).toContainText(shiftedDate);
        await expect(page.locator('.next-type')).toContainText('Fibers');
        await expect(page.locator('.next-pickup .delay-tag')).toContainText('Labor Day');
    }
});

test('reminders page previews and exports the 52-week 2027 schedule with VALARM', async ({ page, context, baseURL }) => {
    await page.clock.setFixedTime(new Date('2026-12-26T10:00:00'));
    await context.addCookies([
        { name: 'recycling_town', value: 'maplewood', url: baseURL },
        { name: 'recycling_zone', value: 'Monday', url: baseURL },
    ]);
    await page.goto('/reminders');

    await expect(page.locator('.sub-lede')).toContainText('2027');

    const previewBtn = page.getByRole('button', { name: /Preview all 52 reminders first/ });
    await tapOrClick(previewBtn);

    const dialog = page.getByRole('dialog');
    await expect(dialog.locator('#preview-title')).toHaveText('Your 2027 reminders');
    const rows = dialog.locator('tbody tr');
    await expect(rows).toHaveCount(52);
    await expect(rows.first()).toContainText('Mon, Jan 4');
    await expect(rows.first()).toContainText('Commingled');
    await expect(rows.last()).toContainText('Mon, Dec 27');
    await expect(rows.last()).toContainText('Fibers');
    await dialog.getByRole('button', { name: 'Close' }).click();

    // Google Calendar CSV download
    const csvDownloadPromise = page.waitForEvent('download');
    await tapOrClick(page.getByRole('button', { name: /Google Calendar/ }));
    const csvDownload = await csvDownloadPromise;
    expect(csvDownload.suggestedFilename()).toBe('maplewood_recycling_Monday_2027.csv');
    const csvContent = await fs.readFile(await csvDownload.path(), 'utf8');
    expect(csvContent).toContain('Recycling (Commingled),2027-01-03,8:00 PM,9:00 PM,False');
    expect(csvContent).toContain('Reminder: Recycling Delay (Memorial Day),2027-05-30,8:00 PM,9:00 PM,False');
    expect(csvContent).toContain('Reminder: Recycling Delay (Labor Day),2027-09-05,8:00 PM,9:00 PM,False');

    // Reset and test Apple Calendar ICS download
    await tapOrClick(page.getByRole('button', { name: 'Start over' }));
    const icsDownloadPromise = page.waitForEvent('download');
    await tapOrClick(page.getByRole('button', { name: /Apple Calendar/ }));
    const icsDownload = await icsDownloadPromise;
    expect(icsDownload.suggestedFilename()).toBe('maplewood_recycling_Monday_2027.ics');
    const icsContent = await fs.readFile(await icsDownload.path(), 'utf8');
    expect(icsContent).toContain('BEGIN:VCALENDAR');
    expect(icsContent).toContain('BEGIN:VALARM');
    expect(icsContent).toContain('SUMMARY:Recycling (Commingled)');
    expect(icsContent).toContain('SUMMARY:Recycling (Fibers)');
});

test('home calendar nudge links directly to /reminders', async ({ page, context, baseURL }) => {
    await page.clock.setFixedTime(new Date('2026-12-26T10:00:00'));
    await context.addCookies([
        { name: 'recycling_town', value: 'maplewood', url: baseURL },
        { name: 'recycling_zone', value: 'Monday', url: baseURL },
    ]);
    await page.goto('/');

    const nudge = page.locator('.schedule-cal-nudge');
    await expect(nudge).toBeVisible();
    await expect(nudge).toContainText('2027');
    const cta = nudge.getByRole('link', { name: /Add to calendar/ });
    await expect(cta).toHaveAttribute('href', '/reminders');
    await tapOrClick(cta);
    await expect(page).toHaveURL(/\/reminders$/);
});
