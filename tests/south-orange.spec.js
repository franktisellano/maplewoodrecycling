import { test, expect } from '@playwright/test';
import fs from 'node:fs/promises';

async function pickTown(page, name) {
    const btn = page.getByRole('button', { name, exact: true });
    if (test.info().project.use.hasTouch) await btn.tap();
    else await btn.click();
    await expect(btn).toHaveAttribute('aria-pressed', 'true');
}

async function chooseZone(page, day) {
    const input = page.locator(`.zone-picker input[value="${day}"]`);
    const card = input.locator('xpath=..');
    if (test.info().project.use.hasTouch) await card.tap();
    else await card.click();
    await expect(input).toBeChecked();
}

test('switching to South Orange shows West/East zones and updates footer', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-26T10:00:00'));
    await page.goto('/');

    await pickTown(page, 'South Orange');
    await expect(page.locator('.zone-picker .choice')).toHaveCount(2);
    await expect(page.locator('.zone-picker')).toContainText('West Side');
    await expect(page.locator('.zone-picker')).toContainText('East Side');
    await expect(page.locator('.site-footer')).toContainText('South Orange DPW schedule');
    await expect(page.locator('.site-footer a').first()).toHaveAttribute('href', 'https://www.southorange.org/489/Curbside-Recycling');

    // West Side: Thu Dec 31 (Fibers) -> Thu Jan 7 (Commingled)
    await expect(page.locator('.next-date')).toContainText('Thursday, Dec 31');
    await expect(page.locator('.next-type')).toContainText('Fibers');
    const westLater = page.locator('.weeks li').first();
    await expect(westLater.locator('.week-date')).toContainText('Thu, Jan 7');
    await expect(westLater.locator('.type-name')).toContainText('Commingled');

    // East Side: Sat Dec 26 (Commingled · Christmas Day) -> Sat Jan 2 (Fibers · New Year's Day) -> Fri Jan 8 (Commingled)
    await chooseZone(page, 'Friday');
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

test('Memorial Day 2027 does not delay South Orange pickups', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-05-31T10:00:00'));
    await page.goto('/');

    await pickTown(page, 'South Orange');
    await expect(page.locator('.next-date')).toContainText('Thursday, Jun 3');
    await expect(page.locator('.next-pickup .delay-tag')).toHaveCount(0);
    await expect(page.locator('.notice')).toHaveCount(0);

    await chooseZone(page, 'Friday');
    await expect(page.locator('.next-date')).toContainText('Friday, Jun 4');
    await expect(page.locator('.next-pickup .delay-tag')).toHaveCount(0);
    await expect(page.locator('.notice')).toHaveCount(0);
});

test('Thanksgiving 2027 shifts both South Orange zones back one day', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-11-24T10:00:00'));
    await page.goto('/');

    await pickTown(page, 'South Orange');
    await expect(page.locator('.next-date')).toContainText('Friday, Nov 26');
    await expect(page.locator('.next-pickup .delay-tag')).toContainText('Thanksgiving');
    await expect(page.locator('.notice')).toBeVisible();

    await chooseZone(page, 'Friday');
    await expect(page.locator('.next-date')).toContainText('Saturday, Nov 27');
    await expect(page.locator('.next-pickup .delay-tag')).toContainText('Thanksgiving');
    await expect(page.locator('.notice')).toBeVisible();
});

test('guidelines move cartons and aseptic packaging between Maplewood and South Orange', async ({ page }) => {
    await page.goto('/guidelines');

    const fibersList = page.locator('[aria-labelledby="fibers-title"] .yes-list');
    const commingledList = page.locator('[aria-labelledby="commingled-title"] .yes-list');

    // Maplewood default: cartons in Fibers
    await expect(fibersList).toContainText('Gable-top cartons');
    await expect(commingledList).not.toContainText('Gable-top cartons');

    // South Orange: cartons and aseptic packaging in Commingled
    await pickTown(page, 'South Orange');
    await expect(fibersList).not.toContainText('Gable-top cartons');
    await expect(commingledList).toContainText('Gable-top cartons');
    await expect(commingledList).toContainText('Aseptic packaging');
    await expect(page.locator('.keep-out .aside')).toContainText('Drop boxes');
});

test('reminders page previews and exports South Orange 2027 schedules', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-26T10:00:00'));
    await page.goto('/reminders');

    await pickTown(page, 'South Orange');
    await expect(page.getByText('Wednesday Night')).toBeVisible();

    // West Side: 52 rows (Thu Jan 7 -> Thu Dec 30)
    const previewBtn = page.getByRole('button', { name: 'Preview the reminders first' });
    if (test.info().project.use.hasTouch) await previewBtn.tap();
    else await previewBtn.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.locator('tbody tr')).toHaveCount(52);
    await expect(dialog.locator('tbody tr').first()).toContainText('Thu, Jan 7');
    await expect(dialog.locator('tbody tr').last()).toContainText('Thu, Dec 30');
    await dialog.getByRole('button', { name: 'Close' }).click();

    const csvDownloadPromise = page.waitForEvent('download');
    const googleBtn = page.getByRole('button', { name: /Google Calendar/ });
    if (test.info().project.use.hasTouch) await googleBtn.tap();
    else await googleBtn.click();
    const csvDownload = await csvDownloadPromise;
    expect(csvDownload.suggestedFilename()).toBe('south_orange_recycling_West_2027.csv');

    // East Side: 53 rows (Sat Jan 2 New Year's Day -> Fri Dec 31)
    await page.getByRole('button', { name: 'Start over' }).click();
    await chooseZone(page, 'Friday');
    if (test.info().project.use.hasTouch) await previewBtn.tap();
    else await previewBtn.click();
    await expect(dialog.locator('tbody tr')).toHaveCount(53);
    await expect(dialog.locator('tbody tr').first()).toContainText('Sat, Jan 2');
    await expect(dialog.locator('tbody tr').first()).toContainText("New Year's Day");
    await expect(dialog.locator('tbody tr').last()).toContainText('Fri, Dec 31');
    await dialog.getByRole('button', { name: 'Close' }).click();

    const icsDownloadPromise = page.waitForEvent('download');
    const appleBtn = page.getByRole('button', { name: /Apple Calendar/ });
    if (test.info().project.use.hasTouch) await appleBtn.tap();
    else await appleBtn.click();
    const icsDownload = await icsDownloadPromise;
    expect(icsDownload.suggestedFilename()).toBe('south_orange_recycling_East_2027.ics');
    const icsContent = await fs.readFile(await icsDownload.path(), 'utf8');
    expect(icsContent).toContain('X-WR-CALNAME:South Orange Recycling');
});

test('displays SOMA Recycling branding by default', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.wordmark')).toHaveAttribute('aria-label', 'SOMA Recycling');
    await expect(page).toHaveTitle('SOMA Recycling');
});
