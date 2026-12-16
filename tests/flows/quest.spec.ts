/** The owner's phone check as a test: train, rest an injury, close and reopen, back up and restore. */
import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { closeAndReopen, finishExercise, finishSetup, heading, openApp, pick, startQuest, tap } from './player.ts';

/** Fails if any part of the page is wider than the phone. */
async function expectNoSideScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

test('first launch to a finished session, which survives closing the app', async ({ page, baseURL }) => {
  const errors: string[] = [];
  const outsideRequests: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== new URL(baseURL!).origin) outsideRequests.push(request.url());
  });

  await openApp(page);
  await finishSetup(page);
  await expect(heading(page, 'Today’s quest: strength')).toBeVisible();
  await expectNoSideScroll(page);

  await startQuest(page);
  await expect(heading(page, 'Easy march in place')).toBeVisible();
  await expect(page.getByText('Stop if you feel chest pain')).toBeVisible();
  await expectNoSideScroll(page);

  // One tap runs the whole warm-up: six moves of 30 seconds.
  await tap(page, 'Start warm-up');
  for (let move = 1; move <= 6; move += 1) {
    await expect(page.getByText(`Warm-up: ${move} of 6`)).toBeVisible();
    await page.clock.fastForward(31_000);
  }

  await finishExercise(page, 'Wall push-up');
  // Closing the app in the middle of a quest goes straight back to the same place.
  await closeAndReopen(page);
  await finishExercise(page, 'Seated shoulder-blade squeeze');
  await finishExercise(page, 'Sit-to-stand');
  await finishExercise(page, 'Lying heel tap');
  await tap(page, 'Skip cooldown');
  await pick(page, 'No');
  await tap(page, 'Finish quest');

  await expect(heading(page, 'Quest complete')).toBeVisible();
  await expect(page.getByText('1 of 3 sessions this week')).toBeVisible();
  await expect(page.getByText('8 and 8 reps').first()).toBeVisible();
  await expect(page.getByText('Saved on this phone')).toBeVisible();
  await closeAndReopen(page);
  await expect(heading(page, 'Today’s training is done')).toBeVisible();
  await expect(page.getByText('1 of 3 sessions this week')).toBeVisible();

  expect(errors).toEqual([]);
  expect(outsideRequests).toEqual([]);
});

test('switching on Knee changes Sit-to-stand to Glute bridge, also in a paused quest', async ({ page }) => {
  await openApp(page);
  await finishSetup(page);
  await expect(page.getByText('Sit-to-stand')).toBeVisible();
  await startQuest(page);
  await tap(page, 'Pause');
  await tap(page, 'Come back later today');

  await tap(page, 'Settings');
  await page.getByRole('switch', { name: 'Knee' }).check();
  await expectNoSideScroll(page);
  await tap(page, 'Camp');
  await tap(page, 'Resume quest');
  await tap(page, 'Skip warm-up');
  await tap(page, 'Skip');
  await tap(page, 'Skip');
  await expect(heading(page, 'Glute bridge')).toBeVisible();

  await tap(page, 'Swap');
  await expect(page.getByText('The other choices work your knee')).toBeVisible();
});

test('This hurts switches the exercise off, rests the area, and still counts', async ({ page }) => {
  await openApp(page);
  await finishSetup(page);
  await startQuest(page);
  await tap(page, 'Skip warm-up');
  await tap(page, 'This hurts');
  await page.getByRole('switch', { name: 'Shoulder' }).check();
  await tap(page, 'Stop it and rest these areas');
  await expect(heading(page, 'Sit-to-stand')).toBeVisible();
  await expect(page.getByText('Today is a day of rest for your shoulder. Let it recover. Pull will rest too.')).toBeVisible();

  await tap(page, 'Pause');
  await tap(page, 'Finish here');
  await pick(page, 'No');
  await tap(page, 'Finish quest');
  await expect(page.getByText('1 of 3 sessions this week')).toBeVisible();
  await expect(page.getByText('Stopped for pain')).toBeVisible();

  await tap(page, 'Back to camp');
  await tap(page, 'Settings');
  await expect(page.getByRole('switch', { name: 'Shoulder' })).toBeChecked();
  await page.locator('summary', { hasText: 'Push' }).click();
  await expect(page.getByRole('switch', { name: 'Wall push-up Resting for your shoulder', exact: true })).not.toBeChecked();
});

test('soreness cautions and pain rests, before the session starts', async ({ page }) => {
  await openApp(page);
  await finishSetup(page);
  await tap(page, 'Start quest');
  await pick(page, 'Yes');
  await page.getByRole('group', { name: 'Shoulder' }).getByRole('radio', { name: 'Sore' }).check();
  await page.getByRole('group', { name: 'Hip' }).getByRole('radio', { name: 'Pain' }).check();
  await expect(page.getByText('Your shoulder is sore. Go gently, and stop if it turns into pain.')).toBeVisible();
  await expect(page.getByText('Today is a day of rest for your hip. Let it recover. Legs will rest too.')).toBeVisible();
  await expect(page.getByText('Counter plank')).toBeVisible();
  await expectNoSideScroll(page);
  await tap(page, 'Begin');
  await tap(page, 'Skip warm-up');
  await expect(page.getByText('Your shoulder is sore')).toBeVisible();
});

test('a short endurance quest is timed by the clock and takes the endurance turn', async ({ page }) => {
  await openApp(page);
  await finishSetup(page);
  await tap(page, 'Short quest');
  await pick(page, 'No');
  await pick(page, 'Easy walk');
  await tap(page, 'Begin');
  await tap(page, 'Start timer');
  await page.clock.fastForward(5 * 60_000); // as if the phone was locked during the walk
  await expect(page.getByText('Time is up. Well done.')).toBeVisible();
  await tap(page, 'Log it');
  await pick(page, 'Too easy');
  await tap(page, 'Next');
  await pick(page, 'No');
  await tap(page, 'Finish quest');
  await expect(page.getByText('5 min')).toBeVisible();

  await page.clock.setSystemTime(new Date(2026, 11, 15, 9, 0));
  await closeAndReopen(page);
  await expect(heading(page, 'Today’s quest: strength')).toBeVisible();
});

test('a backup restores everything after the save is lost', async ({ page }) => {
  await openApp(page);
  await finishSetup(page, 'Rowan');
  await startQuest(page);
  await tap(page, 'Skip warm-up');
  await finishExercise(page, 'Wall push-up');
  await tap(page, 'Pause');
  await tap(page, 'Finish here');
  await pick(page, 'No');
  await tap(page, 'Finish quest');
  await tap(page, 'Back to camp');
  await tap(page, 'Settings');

  // The test browser has no share sheet, so this uses the download path.
  await page.evaluate(() => Object.defineProperty(navigator, 'canShare', { value: undefined }));
  const downloading = page.waitForEvent('download');
  await tap(page, 'Save a backup');
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('ember-and-oath-backup-2026-12-14.json');
  const buffer = await readFile(await download.path());

  await page.evaluate(() => new Promise((done) => { indexedDB.deleteDatabase('ember-and-oath').onsuccess = done; }));
  await closeAndReopen(page);
  await expect(heading(page, 'Put the camp on your Home Screen')).toBeVisible();

  const choose = page.getByLabel('Backup file');
  await choose.setInputFiles({ name: 'wrong.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await expect(page.getByText('not an Ember & Oath backup')).toBeVisible();
  await choose.setInputFiles({ name: 'saved.json', mimeType: 'application/json', buffer });
  await expect(page.getByText('Rowan, with 1 session logged')).toBeVisible();
  await page.getByRole('button', { name: 'Restore', exact: true }).click();
  await expect(heading(page, 'Rowan’s camp')).toBeVisible();
  await expect(page.getByText('1 of 3 sessions this week')).toBeVisible();
  await closeAndReopen(page);
  await expect(heading(page, 'Rowan’s camp')).toBeVisible();
});
