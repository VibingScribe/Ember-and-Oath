/** The placeholder Camp loads, fits an iPhone, and contacts no other site. */
import { expect, test } from '@playwright/test';

test('Camp opens, fits the screen and stays private', async ({ page, baseURL }) => {
  const errors: string[] = [];
  const outsideRequests: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== new URL(baseURL!).origin) outsideRequests.push(request.url());
  });

  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Ember & Oath' })).toBeVisible();
  await expect(page.getByText('30 skills and 62 exercises')).toBeVisible();

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
  expect(outsideRequests).toEqual([]);
});
