/** Steps that several screen tests share: first launch, starting a quest, and logging exercises. */
import { expect, type Page } from '@playwright/test';

/** A Monday morning, so the week and today's quest are the same on every run. */
export const MONDAY_MORNING = new Date(2026, 11, 14, 9, 0);

export const tap = (page: Page, name: string | RegExp) => page.getByRole('button', { name }).click();
/** Chooses an answer. The name can be the start of a longer label. */
export const pick = (page: Page, name: string) => page.getByRole('radio', { name: new RegExp(`^${name}\\b`) }).check();
export const heading = (page: Page, name: string | RegExp) => page.getByRole('heading', { name });

/** Opens the app on a Monday with a clock the test controls. */
export async function openApp(page: Page): Promise<void> {
  await page.clock.install({ time: MONDAY_MORNING });
  await page.goto('./');
}

/** Goes through first launch with the default schedule and nothing switched on. */
export async function finishSetup(page: Page, name = 'Wren'): Promise<void> {
  await tap(page, 'Continue in this browser');
  await expect(page.getByRole('button', { name: 'Continue' })).toBeDisabled();
  await pick(page, 'No');
  await tap(page, 'Continue');
  await page.getByLabel('Name').fill(name);
  for (const title of ['Anything to protect?', 'What do you have?', 'How much time?']) {
    await tap(page, 'Continue');
    await expect(heading(page, title)).toBeVisible();
  }
  await tap(page, 'Enter the camp');
  await expect(heading(page, `${name}’s camp`)).toBeVisible();
}

/** Starts today's quest with nothing sore. */
export async function startQuest(page: Page): Promise<void> {
  await tap(page, 'Start quest');
  await pick(page, 'No');
  await tap(page, 'Begin');
}

/** Logs every set of the exercise on screen and says it felt about right. */
export async function finishExercise(page: Page, name: string): Promise<void> {
  await expect(heading(page, name)).toBeVisible();
  const logWithoutTimer = page.getByRole('button', { name: 'Log without the timer' });
  for (let set = 1; set <= 2; set += 1) {
    if (await logWithoutTimer.isVisible()) await logWithoutTimer.click();
    await tap(page, `Log set ${set}`);
    if (set === 1) await tap(page, 'Start set 2 now');
  }
  await pick(page, 'About right');
  await tap(page, 'Next');
}

/** Ends the quest early and answers that nothing hurt. */
export async function finishHere(page: Page): Promise<void> {
  await tap(page, 'Pause');
  await tap(page, 'Finish here');
  await pick(page, 'No');
  await tap(page, 'Finish quest');
  await expect(heading(page, 'Quest complete')).toBeVisible();
}

/**
 * Closes and reopens the app. The half second is about as fast as a person can
 * swipe it away; each tap is written to the phone well within that time.
 */
export async function closeAndReopen(page: Page): Promise<void> {
  await page.waitForTimeout(500);
  await page.reload();
}

/** Fails if any part of the page is wider than the phone. */
export async function expectNoSideScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

/** Opens the app as a player who already has this save, by restoring it as a backup file. */
export async function openWithSave(page: Page, save: object, time = MONDAY_MORNING): Promise<void> {
  await page.clock.install({ time });
  await page.goto('./');
  const buffer = Buffer.from(JSON.stringify({ app: 'ember-and-oath', save }));
  await page.getByLabel('Backup file').setInputFiles({ name: 'saved.json', mimeType: 'application/json', buffer });
  await page.getByRole('button', { name: 'Restore', exact: true }).click();
  await expect(heading(page, /camp$/)).toBeVisible();
}
