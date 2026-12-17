/** Milestone 2 as the player sees it: rising targets, Trials, mastery, the star map and older saves. */
import { expect, test, type Page } from '@playwright/test';
import {
  closeAndReopen, expectNoSideScroll, finishExercise, finishSetup, heading, openApp, openWithSave, pick, startQuest, tap,
} from './player.ts';

/** A new player on Monday 14 December, as the app saves it. */
const newSave = {
  saveVersion: 2,
  createdDay: '2026-12-14',
  lastBackupDay: null,
  profile: { name: 'Wren', gender: null, injuries: [], limits: [], gear: [], switchedOff: [], days: 3, minutes: 25 },
  progress: { exercises: {}, mastered: {}, picked: {} },
  weeks: [{ start: '2026-12-14', goal: 3 }],
  checkIn: null,
  session: null,
  events: [],
};
const STARS = 30;
const star = (page: Page, name: RegExp) => page.getByRole('button', { name });

/** Ends the quest early and answers that nothing hurt. */
async function finishHere(page: Page): Promise<void> {
  await tap(page, 'Pause');
  await tap(page, 'Finish here');
  await pick(page, 'No');
  await tap(page, 'Finish quest');
  await expect(heading(page, 'Quest complete')).toBeVisible();
}

/** Tries the goal of Wall push-up and meets it in both sets. */
async function passTrial(page: Page): Promise<void> {
  await tap(page, /Try the goal: 14 reps/);
  await expect(page.getByText('If you miss it, nothing changes')).toBeVisible();
  await tap(page, 'Log set 1');
  await tap(page, 'Start set 2 now');
  await tap(page, 'Log set 2');
  await expect(page.getByText('You reached the goal!')).toBeVisible();
  await pick(page, 'Very hard');
  await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled();
  await page.getByRole('group', { name: 'Did your form stay good' }).getByRole('radio', { name: 'Yes' }).check();
  await tap(page, 'Next');
}

test('a target rises after "About right", and the next quest uses it', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await openApp(page);
  await finishSetup(page);
  await startQuest(page);
  await tap(page, 'Skip warm-up');
  await finishExercise(page, 'Wall push-up');
  await finishHere(page);
  await expect(page.getByText('Next time: 8 → 10 reps')).toBeVisible();

  await tap(page, 'Back to camp');
  await tap(page, 'Skills');
  await expect(page.getByText('Target 10 reps, goal 14 reps')).toBeVisible();
  await expectNoSideScroll(page);
  await closeAndReopen(page);
  await tap(page, 'Skills');
  await expect(page.getByText('Target 10 reps, goal 14 reps')).toBeVisible();
  expect(errors).toEqual([]);
});

test('a locked star says what opens it, and a passed Trial counts as one goal day', async ({ page }) => {
  await openApp(page);
  await finishSetup(page);
  await tap(page, 'Skills');
  await star(page, /^Push level 2: Incline push\. Locked/).click();
  await expect(page.getByText('Opens when you master Wall push.')).toBeVisible();
  await expect(page.getByText('Wall push-up (2 sets of 14 reps)')).toBeVisible();
  await tap(page, 'Close');
  await tap(page, 'Camp');

  await startQuest(page);
  await tap(page, 'Skip warm-up');
  await passTrial(page);
  await finishHere(page);
  await expect(page.getByText('Trial passed!')).toBeVisible();
  await expect(page.getByText('Goal reached on 1 of 2 days.')).toBeVisible();
});

test('a second goal day masters the skill and opens the next star', async ({ page }) => {
  const exercises = { 'wall-pushup': { target: 8, misses: 0, goalDays: ['2026-12-12'] } };
  await openWithSave(page, { ...newSave, progress: { ...newSave.progress, exercises } });
  await startQuest(page);
  await tap(page, 'Skip warm-up');
  await passTrial(page);
  await finishHere(page);
  await expect(page.getByText('Skill mastered: Wall push')).toBeVisible();
  await expect(page.getByText('Now open on the star map: Incline push.')).toBeVisible();
  await tap(page, 'Back to camp');
  await tap(page, 'Skills');
  await expect(star(page, /Wall push\. Mastered/)).toBeVisible();
  await expect(star(page, /Incline push\. Training now/)).toBeVisible();
});

test('the star map tells injury, missing gear and a fork apart, and the player picks the path', async ({ page }) => {
  const ids = ['push-1', 'push-2', 'push-3', 'pull-1', 'pull-2', 'pull-3'];
  const mastered = Object.fromEntries(ids.map((id) => [id, '2026-12-14']));
  await openWithSave(page, { ...newSave, progress: { ...newSave.progress, mastered } });
  await tap(page, 'Skills');
  await star(page, /^Pull level 4: Row\. Needs gear/).click();
  await expect(page.getByText('Needs gear: resistance band, or smooth floor and a towel')).toBeVisible();
  await tap(page, 'Close');

  await expect(star(page, /Full push-up\. Training now/)).toBeVisible();
  await star(page, /Overhead press pattern\. Open/).click();
  await tap(page, 'Train this next');
  await expect(star(page, /Overhead press pattern\. Training now/)).toBeVisible();
  await tap(page, 'Camp');
  await expect(page.getByText('Counter pike press')).toBeVisible();

  await tap(page, 'Settings');
  await page.getByRole('switch', { name: 'Shoulder' }).check();
  await tap(page, 'Skills');
  await star(page, /Full push-up\. Sealed/).click();
  await expect(page.getByText('Sealed for now because your shoulder is resting')).toBeVisible();
  await tap(page, 'Close');
  await expect(star(page, /Wall push\. Mastered/)).toBeVisible();

  await tap(page, 'Settings');
  await page.getByRole('switch', { name: 'Shoulder' }).click();
  await expect(page.getByText('come back at their starting targets')).toBeVisible();
  await tap(page, 'Yes, it is ready');
  await expect(page.getByRole('switch', { name: 'Shoulder' })).not.toBeChecked();
});

test('a stretch done one side at a time is timed for each side', async ({ page }) => {
  await openWithSave(page, { ...newSave, progress: { ...newSave.progress, mastered: { 'mob-1': '2026-12-14' } } });
  await tap(page, 'Recovery');
  await pick(page, 'No');
  await pick(page, 'Half-kneeling hip stretch');
  await tap(page, 'Begin');
  await tap(page, 'Start timer');
  await page.clock.fastForward(21_000);
  await tap(page, 'Switch sides');
  await expect(page.getByText('First side done')).toBeVisible();
  await tap(page, 'Start second side');
  await page.clock.fastForward(21_000);
  await expect(page.getByText('20 seconds each side', { exact: true })).toBeVisible();
  await tap(page, 'Log set 1');
  await expect(page.getByRole('button', { name: 'Start set 2 now' })).toBeVisible();
});

test('intervals show the round and the pace, and a long one can be an Expedition', async ({ page }) => {
  const mastered = { 'end-1': '2026-12-14', 'end-2': '2026-12-14' };
  const events = [{
    id: Date.parse('2026-12-14T09:00:00Z'), day: '2026-12-14', endedAt: 1, kind: 'training', type: 'strength', sore: [], painReported: false, steps: [],
  }];
  const profile = { ...newSave.profile, minutes: 10 };
  await openWithSave(page, { ...newSave, profile, events, progress: { ...newSave.progress, mastered } }, new Date(2026, 11, 15, 9, 0));
  await tap(page, 'Start quest');
  await pick(page, 'No');
  await expect(page.getByText('Endurance · 3 rounds')).toBeVisible();
  await pick(page, 'Expedition: Walking intervals');
  await tap(page, 'Begin');
  await tap(page, 'Start timer');
  await expect(page.getByText('Round 1 of 5: ▽ Easy')).toBeVisible();
  await page.clock.fastForward(2 * 60_000 + 1_000);
  await expect(page.getByText('Round 1 of 5: ▲ Fast')).toBeVisible();
  await page.clock.fastForward(60_000);
  await expect(page.getByText('Round 2 of 5: ▽ Easy')).toBeVisible();
});

test('a long break is met with a welcome and gentler targets', async ({ page }) => {
  const id = Date.parse('2026-12-14T09:00:00Z');
  const events = [{ id, day: '2026-12-14', endedAt: id, kind: 'training', type: 'strength', sore: [], painReported: false, steps: [] }];
  const exercises = { 'wall-pushup': { target: 12, misses: 0, goalDays: [] } };
  await openWithSave(page, { ...newSave, events, progress: { ...newSave.progress, exercises } }, new Date(2026, 11, 28, 9, 0));
  await expect(page.getByText('Welcome back. Targets start gently today')).toBeVisible();
  await expect(page.getByText('Push · 2 sets of 8 reps')).toBeVisible();
});

test('every star is big enough to tap and none overlap', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await openWithSave(page, newSave);
  await tap(page, 'Skills');
  const boxes = await Promise.all((await page.locator('.star-map button').all()).map((button) => button.boundingBox()));
  expect(boxes).toHaveLength(STARS);
  boxes.forEach((a, index) => {
    expect(Math.min(a!.width, a!.height)).toBeGreaterThanOrEqual(44);
    for (const b of boxes.slice(index + 1)) {
      const apart = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      expect(apart, `star ${index}`).toBeGreaterThanOrEqual(44);
    }
  });
  await expectNoSideScroll(page);
});
