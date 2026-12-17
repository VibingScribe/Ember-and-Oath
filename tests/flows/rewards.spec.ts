/** Milestone 3 as the player sees it: XP, the d20, the end of a week, the streak, Away mode and coming back. */
import { expect, test, type Page } from '@playwright/test';
import {
  closeAndReopen, expectNoSideScroll, finishHere, finishSetup, heading, openApp, openWithSave, startQuest, tap,
} from './player.ts';

/** A finished session as Milestone 2 saved it, so these tests also cover the upgrade. */
const session = (day: string, type: string) => {
  const id = Date.parse(`${day}T09:00:00Z`);
  return { id, day, endedAt: id + 1, kind: 'training', type, sore: [], painReported: false, steps: [] };
};
/** A player from Milestone 2 with two of three sessions done in the week of Monday 14 December. */
const twoOfThree = {
  saveVersion: 2,
  createdDay: '2026-12-14',
  lastBackupDay: null,
  profile: { name: 'Wren', gender: null, injuries: [], limits: [], gear: [], switchedOff: [], days: 3, minutes: 25 },
  progress: { exercises: {}, mastered: {}, picked: {} },
  weeks: [{ start: '2026-12-14', goal: 3 }],
  checkIn: null,
  session: null,
  events: [session('2026-12-14', 'strength'), session('2026-12-15', 'endurance')],
};
const at = (month: number, day: number) => new Date(2026, month - 1, day, 9, 0);

/** Makes every roll of the die a 3, which is common. */
async function fixTheDie(page: Page): Promise<void> {
  await page.addInitScript(() => (Math.random = () => 0.1));
}

/** Does one set of the first exercise, then ends the quest. */
async function quickQuest(page: Page): Promise<void> {
  await tap(page, 'Skip warm-up');
  await tap(page, 'Log set 1');
  await finishHere(page);
}

test('a first quest gives XP, a level and a roll, and the pack keeps them', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await fixTheDie(page);
  await openApp(page);
  await finishSetup(page);
  await expect(page.getByText('Meet this week’s goal to light the fire.')).toBeVisible();
  await startQuest(page);
  await quickQuest(page);

  await expect(page.getByText('+120 XP')).toBeVisible();
  await expect(page.getByText('You reached level 2!')).toBeVisible();
  await expect(page.getByText('Day 1 on the road')).toBeVisible();
  await tap(page, 'Roll the d20');
  await expect(page.getByText('You rolled 3: common.')).toBeVisible();
  await expect(page.getByText('Tin Mug')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Roll the d20' })).toBeHidden();
  await expectNoSideScroll(page);

  await tap(page, 'Back to camp');
  await closeAndReopen(page);
  await expect(page.getByText('20 of 125 XP to level 3')).toBeVisible();
  await tap(page, 'Pack: 10 Embers');
  await expect(heading(page, 'Your pack')).toBeInViewport();
  await expect(page.getByText('common: 1 of 18')).toBeVisible();
  await expect(page.getByText('Tin Mug')).toBeVisible();
  await expectNoSideScroll(page);
  await tap(page, 'Close');

  // A second session on the same day is welcome, but it is extra.
  await tap(page, 'Log extra training');
  await tap(page, 'Begin');
  await tap(page, 'Start timer');
  await page.clock.fastForward(10 * 60_000);
  await tap(page, 'Log it');
  await finishHere(page);
  await expect(page.getByText('this one was extra')).toBeVisible();
  await expect(page.getByText('20 of 125 XP to level 3')).toBeVisible();
  expect(errors).toEqual([]);
});

test('meeting the weekly goal pays at once, with a chest', async ({ page }) => {
  await fixTheDie(page);
  await openWithSave(page, twoOfThree, at(12, 17));
  await expect(page.getByText('2 training sessions')).toBeVisible();
  await tap(page, 'Put everything in your pack');
  await expect(heading(page, 'New rewards')).toBeHidden();

  await startQuest(page);
  await quickQuest(page);
  await expect(page.getByText('3 of 3 sessions this week')).toBeVisible();
  await expect(page.getByText('Weekly goal met')).toBeVisible();
  await tap(page, 'Roll the d20');
  await tap(page, 'Open the weekly chest');
  await expect(page.getByText('You rolled 3: uncommon. A weekly chest is always uncommon or better.')).toBeVisible();
  await tap(page, 'Back to camp');
  await expect(page.getByText('1-week streak')).toBeVisible();
  await expect(heading(page, 'Today’s training is done')).toBeVisible();
});

test('a rest token covers a missed session, and a quiet week only lowers the fire', async ({ page }) => {
  await openWithSave(page, twoOfThree, at(12, 21));
  await expect(page.getByText('Weekly goal met, with 1 rest token')).toBeVisible();
  await expect(page.getByText('1-week streak', { exact: true })).toBeVisible();
  await expectNoSideScroll(page);
  await tap(page, 'Put everything in your pack');
  await closeAndReopen(page);
  await expect(heading(page, 'New rewards')).toBeHidden();

  // Nine days later: one quiet week has passed.
  await page.clock.setSystemTime(at(12, 30));
  await closeAndReopen(page);
  await expect(page.getByText('1-week streak. The fire burns low; meet this week’s goal to carry it on.')).toBeVisible();
  await expect(heading(page, 'Welcome back')).toBeVisible();
  await expect(page.getByText('2 days on the road, and all of it is still yours.')).toBeVisible();
  await expect(page.getByText(/miss|lost|fail/i)).toHaveCount(0);
  await page.getByRole('main').getByRole('button', { name: 'Short quest' }).click();
  await expect(heading(page, 'Choose a short quest')).toBeVisible();
});

test('on a small phone, the button for today’s quest is in view without scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await openApp(page);
  await finishSetup(page);
  const start = await page.getByRole('button', { name: 'Start quest' }).boundingBox();
  const tabs = await page.getByRole('navigation', { name: 'Main' }).boundingBox();
  expect(start!.y + start!.height).toBeLessThanOrEqual(tabs!.y);
});

test('Away mode pauses the weeks until the player is back', async ({ page }) => {
  await openWithSave(page, twoOfThree, at(12, 21));
  await tap(page, 'Put everything in your pack');
  await tap(page, 'Settings');
  await page.getByRole('switch', { name: 'I am traveling or unwell' }).check();
  await tap(page, 'Camp');
  await expect(heading(page, 'Away mode is on')).toBeVisible();

  await page.clock.setSystemTime(new Date(2027, 0, 20, 9, 0));
  await closeAndReopen(page);
  await expect(page.getByText('1-week streak, safe while you are away')).toBeVisible();
  await tap(page, 'I’m back');
  await expect(heading(page, 'Away mode is on')).toBeHidden();
  await expect(page.getByText('1-week streak', { exact: true })).toBeVisible();
  await expect(page.getByText('Targets start gently today.')).toBeVisible();
});
