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

async function pickInlineTown(page, name) {
    const btn = page.locator('.inline-town-tabs').getByRole('button', { name, exact: true });
    await tapOrClick(btn);
    await expect(btn).toHaveAttribute('aria-pressed', 'true');
}

async function chooseInlineZone(page, day) {
    const input = page.locator(`.zone-picker input[value="${day}"]`);
    const card = input.locator('xpath=..');
    await tapOrClick(card);
    await expect(input).toBeChecked();
}

test('switching to South Orange via PlaceSwitcher shows West/East zones and updates footer', async ({ page, context, baseURL }) => {
    await page.clock.setFixedTime(new Date('2026-12-26T10:00:00'));
    await context.addCookies([
        { name: 'recycling_town', value: 'maplewood', url: baseURL },
        { name: 'recycling_zone', value: 'Monday', url: baseURL },
    ]);
    await page.goto('/');

    // West Side: Thu Dec 31 (Fibers) -> Thu Jan 7 (Commingled)
    await switchZone(page, 'West Side');
    await expect(page.locator('.site-footer')).toContainText('South Orange DPW schedule');
    await expect(page.locator('.site-footer a').first()).toHaveAttribute('href', 'https://www.southorange.org/489/Curbside-Recycling');
    await expect(page.locator('.next-date')).toContainText('Thursday, Dec 31');
    await expect(page.locator('.next-type')).toContainText('Fibers');
    const westLater = page.locator('.weeks li').first();
    await expect(westLater.locator('.week-date')).toContainText('Thu, Jan 7');
    await expect(westLater.locator('.type-name')).toContainText('Commingled');

    // East Side: Sat Dec 26 (Commingled · Christmas Day) -> Sat Jan 2 (Fibers · New Year's Day) -> Fri Jan 8 (Commingled)
    await switchZone(page, 'East Side');
    await expect(page.locator('.next-date')).toContainText('Saturday, Dec 26');
    await expect(page.locator('.next-type')).toContainText('Commingled');
    await expect(page.locator('.next-pickup .delay-tag')).toContainText('Christmas Day');
    const eastFirstLater = page.locator('.weeks li').nth(0);
    await expect(eastFirstLater.locator('.week-date')).toContainText('Sat, Jan 2');
    await expect(eastFirstLater.locator('.week-date')).toContainText("New Year's Day");
    await expect(eastFirstLater.locator('.type-name')).toContainText('Fibers');
    const eastSecondLater = page.locator('.weeks li').nth(1);
    await expect(eastSecondLater.locator('.week-date')).toContainText('Fri, Jan 8');
    await expect(eastSecondLater.locator('.type-name')).toContainText('Commingled');
});

test('Memorial Day 2027 does not delay South Orange pickups', async ({ page, context, baseURL }) => {
    await page.clock.setFixedTime(new Date('2027-05-31T10:00:00'));
    await context.addCookies([
        { name: 'recycling_town', value: 'south-orange', url: baseURL },
        { name: 'recycling_zone', value: 'Thursday', url: baseURL },
    ]);
    await page.goto('/');

    await expect(page.locator('.next-date')).toContainText('Thursday, Jun 3');
    await expect(page.locator('.next-pickup .delay-tag')).toHaveCount(0);
    await expect(page.locator('.next-delay')).toHaveCount(0);

    await switchZone(page, 'East Side');
    await expect(page.locator('.next-date')).toContainText('Friday, Jun 4');
    await expect(page.locator('.next-pickup .delay-tag')).toHaveCount(0);
    await expect(page.locator('.next-delay')).toHaveCount(0);
});

test('Thanksgiving 2027 shifts both South Orange zones back one day with inline delay', async ({ page, context, baseURL }) => {
    await page.clock.setFixedTime(new Date('2027-11-24T10:00:00'));
    await context.addCookies([
        { name: 'recycling_town', value: 'south-orange', url: baseURL },
        { name: 'recycling_zone', value: 'Thursday', url: baseURL },
    ]);
    await page.goto('/');

    await expect(page.locator('.next-date')).toContainText('Friday, Nov 26');
    await expect(page.locator('.next-pickup .delay-tag')).toContainText('Thanksgiving');
    await expect(page.locator('.next-pickup .next-delay')).toBeVisible();

    await switchZone(page, 'East Side');
    await expect(page.locator('.next-date')).toContainText('Saturday, Nov 27');
    await expect(page.locator('.next-pickup .delay-tag')).toContainText('Thanksgiving');
    await expect(page.locator('.next-pickup .next-delay')).toBeVisible();
});

test('guidelines local preview toggle switches cartons without overwriting saved Maplewood home schedule', async ({ page, context, baseURL }) => {
    await context.addCookies([
        { name: 'recycling_town', value: 'maplewood', url: baseURL },
        { name: 'recycling_zone', value: 'Tuesday', url: baseURL },
    ]);
    await page.goto('/guidelines');

    const fibersList = page.locator('[aria-labelledby="fibers-title"] .yes-list');
    const commingledList = page.locator('[aria-labelledby="commingled-title"] .yes-list');

    // Maplewood saved: cartons in Fibers
    await expect(fibersList).toContainText('Gable-top cartons');
    await expect(commingledList).not.toContainText('Gable-top cartons');

    // Preview South Orange locally: cartons and aseptic packaging move to Commingled
    await pickInlineTown(page, 'South Orange');
    await expect(fibersList).not.toContainText('Gable-top cartons');
    await expect(commingledList).toContainText('Gable-top cartons');
    await expect(commingledList).toContainText('Aseptic packaging');
    await expect(page.locator('.keep-out .aside')).toContainText('Drop boxes');
    await expect(page.locator('.preview-note')).toContainText('your saved schedule stays in Maplewood');

    // Returning to Schedule must still show Maplewood Zone 3 & 4 (Tuesday)!
    await tapOrClick(page.getByRole('link', { name: 'Schedule' }).first());
    await expect(page.locator('.site-footer')).toContainText('Maplewood DPW schedule');
    const cookies = await context.cookies();
    expect(cookies.find((c) => c.name === 'recycling_town')?.value).toBe('maplewood');
    expect(cookies.find((c) => c.name === 'recycling_zone')?.value).toBe('Tuesday');
});

test('reminders page previews and exports South Orange 2027 schedules', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-26T10:00:00'));
    await page.goto('/reminders');

    // First-run on Reminders: buttons stay disabled until a zone is chosen
    await expect(page.getByRole('button', { name: /Google Calendar/ })).toBeDisabled();

    await pickInlineTown(page, 'South Orange');
    await chooseInlineZone(page, 'Thursday');
    await expect(page.getByText('Wednesday Night')).toBeVisible();

    // West Side: 52 rows (Thu Jan 7 -> Thu Dec 30)
    const previewBtn = page.getByRole('button', { name: /Preview all 52 reminders first/ });
    await tapOrClick(previewBtn);
    const dialog = page.getByRole('dialog');
    await expect(dialog.locator('tbody tr')).toHaveCount(52);
    await expect(dialog.locator('tbody tr').first()).toContainText('Thu, Jan 7');
    await expect(dialog.locator('tbody tr').last()).toContainText('Thu, Dec 30');
    await dialog.getByRole('button', { name: 'Close' }).click();

    const csvDownloadPromise = page.waitForEvent('download');
    await tapOrClick(page.getByRole('button', { name: /Google Calendar/ }));
    const csvDownload = await csvDownloadPromise;
    expect(csvDownload.suggestedFilename()).toBe('south_orange_recycling_West_2027.csv');

    // East Side: 53 rows (Sat Jan 2 New Year's Day -> Fri Dec 31)
    await tapOrClick(page.getByRole('button', { name: 'Start over' }));
    await chooseInlineZone(page, 'Friday');
    const previewBtn53 = page.getByRole('button', { name: /Preview all 53 reminders first/ });
    await tapOrClick(previewBtn53);
    await expect(dialog.locator('tbody tr')).toHaveCount(53);
    await expect(dialog.locator('tbody tr').first()).toContainText('Sat, Jan 2');
    await expect(dialog.locator('tbody tr').first()).toContainText("New Year's Day");
    await expect(dialog.locator('tbody tr').last()).toContainText('Fri, Dec 31');
    await dialog.getByRole('button', { name: 'Close' }).click();

    const icsDownloadPromise = page.waitForEvent('download');
    await tapOrClick(page.getByRole('button', { name: /Apple Calendar/ }));
    const icsDownload = await icsDownloadPromise;
    expect(icsDownload.suggestedFilename()).toBe('south_orange_recycling_East_2027.ics');
    const icsContent = await fs.readFile(await icsDownload.path(), 'utf8');
    expect(icsContent).toContain('X-WR-CALNAME:South Orange Recycling');
    expect(icsContent).toContain('BEGIN:VALARM');
});

test('displays SOMA Recycling branding by default', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.wordmark')).toHaveAttribute('aria-label', 'SOMA Recycling');
    await expect(page).toHaveTitle('SOMA Recycling');
});
