/** After one visit the app opens again with no connection, like the airplane mode check. */
import { expect, test } from '@playwright/test';

test('Camp opens again with no connection', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'Covered by Chromium here and by the real iPhone check');
  await page.goto('./');
  await expect(page.getByText('Ready to open offline')).toBeVisible();

  await context.setOffline(true);
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Ember & Oath' })).toBeVisible();
  await expect(page.getByText('30 skills and 62 exercises')).toBeVisible();
});
