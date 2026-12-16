/** After one visit the app opens, saves and reopens with no connection, like the airplane mode check. */
import { expect, test } from '@playwright/test';
import { finishSetup, heading } from './player.ts';

test('first launch and the camp work with no connection', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'Covered by Chromium here and by the real iPhone check');
  await page.goto('./');
  await expect(page.getByText('Ready to open offline')).toBeVisible();

  await context.setOffline(true);
  await page.goto('./');
  await finishSetup(page);
  await page.goto('./');
  await expect(heading(page, 'Wren’s camp')).toBeVisible();
});
