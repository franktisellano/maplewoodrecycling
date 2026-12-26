import { test, expect } from '@playwright/test';
import fs from 'node:fs/promises';

async function choose(page, day) {
    const input = page.locator(`.zone-picker input[value="${day}"]`);
    const card = input.locator('xpath=..');
    if (test.info().project.use.hasTouch) await card.tap();
    else await card.click();
    await expect(input).toBeChecked();
}

test('transitions seamlessly from final 2026 pickup into 2027', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-26T10:00:00'));
    await page.goto('/');

    await expect(page.locator('h1')).toHaveText('Your schedule');

    const expected = [
        { day: 'Monday', firstDate: 'Monday, Dec 28', secondDate: 'Mon, Jan 4' },
        { day: 'Tuesday', firstDate: 'Tuesday, Dec 29', secondDate: 'Tue, Jan 5' },
        { day: 'Wednesday', firstDate: 'Wednesday, Dec 30', secondDate: 'Wed, Jan 6' },
    ];

    for (const { day, firstDate, secondDate } of expected) {
        await choose(page, day);
        await expect(page.locator('.next-date')).toContainText(firstDate);
        await expect(page.locator('.next-type')).toContainText('Fibers');
        const firstLater = page.locator('.weeks li').first();
        await expect(firstLater.locator('.week-date')).toContainText(secondDate);
        await expect(firstLater.locator('.type-name')).toContainText('Commingled');
    }

    await expect(page.getByRole('button', { name: 'Show all of 2027' })).toBeVisible();
});

test('early 2027 shows 2027 eyebrow and starts with Commingled', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-01-02T10:00:00'));
    await page.goto('/');

    await expect(page.locator('h1')).toHaveText('Your schedule');
    await choose(page, 'Monday');
    await expect(page.locator('.next-date')).toContainText('Monday, Jan 4');
    await expect(page.locator('.next-type')).toContainText('Commingled');
});

test('Memorial Day 2027 shifts all three zones back one day', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-05-31T10:00:00'));
    await page.goto('/');

    const expected = [
        { day: 'Monday', shiftedDate: 'Tuesday, Jun 1' },
        { day: 'Tuesday', shiftedDate: 'Wednesday, Jun 2' },
        { day: 'Wednesday', shiftedDate: 'Thursday, Jun 3' },
    ];

    for (const { day, shiftedDate } of expected) {
        await choose(page, day);
        await expect(page.locator('.next-date')).toContainText(shiftedDate);
        await expect(page.locator('.next-type')).toContainText('Fibers');
        await expect(page.locator('.next-pickup .delay-tag')).toContainText('Memorial Day');
        await expect(page.locator('.notice')).toBeVisible();
    }
});

test('Labor Day 2027 shifts all three zones back one day', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-09-05T10:00:00'));
    await page.goto('/');

    const expected = [
        { day: 'Monday', shiftedDate: 'Tuesday, Sep 7' },
        { day: 'Tuesday', shiftedDate: 'Wednesday, Sep 8' },
        { day: 'Wednesday', shiftedDate: 'Thursday, Sep 9' },
    ];

    for (const { day, shiftedDate } of expected) {
        await choose(page, day);
        await expect(page.locator('.next-date')).toContainText(shiftedDate);
        await expect(page.locator('.next-type')).toContainText('Fibers');
        await expect(page.locator('.next-pickup .delay-tag')).toContainText('Labor Day');
    }
});

test('reminders page previews and exports the 52-week 2027 schedule', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-26T10:00:00'));
    await page.goto('/reminders');

    await expect(page.locator('.lede')).toContainText('2027');

    const previewBtn = page.getByRole('button', { name: 'Preview the reminders first' });
    if (test.info().project.use.hasTouch) await previewBtn.tap();
    else await previewBtn.click();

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
    const googleBtn = page.getByRole('button', { name: /Google Calendar/ });
    if (test.info().project.use.hasTouch) await googleBtn.tap();
    else await googleBtn.click();
    const csvDownload = await csvDownloadPromise;
    expect(csvDownload.suggestedFilename()).toBe('maplewood_recycling_Monday_2027.csv');
    const csvContent = await fs.readFile(await csvDownload.path(), 'utf8');
    expect(csvContent).toContain('Recycling (Commingled),2027-01-03,8:00 PM,9:00 PM,False');
    expect(csvContent).toContain('Reminder: Recycling Delay (Memorial Day),2027-05-30,8:00 PM,9:00 PM,False');
    expect(csvContent).toContain('Reminder: Recycling Delay (Labor Day),2027-09-05,8:00 PM,9:00 PM,False');

    // Reset and test Apple Calendar ICS download
    await page.getByRole('button', { name: 'Start over' }).click();
    const icsDownloadPromise = page.waitForEvent('download');
    const appleBtn = page.getByRole('button', { name: /Apple Calendar/ });
    if (test.info().project.use.hasTouch) await appleBtn.tap();
    else await appleBtn.click();
    const icsDownload = await icsDownloadPromise;
    expect(icsDownload.suggestedFilename()).toBe('maplewood_recycling_Monday_2027.ics');
    const icsContent = await fs.readFile(await icsDownload.path(), 'utf8');
    expect(icsContent).toContain('BEGIN:VCALENDAR');
    expect(icsContent).toContain('SUMMARY:Recycling (Commingled)');
    expect(icsContent).toContain('SUMMARY:Recycling (Fibers)');
});

test('2027 reminder banner links to reminders, hides there, and persists dismissal', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-26T10:00:00'));
    await page.goto('/');

    const banner = page.locator('.site-banner');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText('2027');

    const cta = banner.getByRole('link', { name: /Add to calendar/ });
    await expect(cta).toHaveAttribute('href', '/reminders');
    if (test.info().project.use.hasTouch) await cta.tap();
    else await cta.click();

    await expect(page).toHaveURL(/\/reminders$/);
    await expect(banner).toBeHidden();

    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await expect(banner).toBeVisible();

    const dismiss = banner.getByRole('button', { name: 'Dismiss banner' });
    if (test.info().project.use.hasTouch) await dismiss.tap();
    else await dismiss.click();

    await expect(banner).toBeHidden();
    await page.reload();
    await expect(banner).toBeHidden();
});
