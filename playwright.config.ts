/** Screen tests at iPhone size, run against the finished build exactly as it is published. */
import { defineConfig, devices } from '@playwright/test';

const url = 'http://localhost:4173/Ember-and-Oath/';

export default defineConfig({
  testDir: 'tests/flows',
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: { baseURL: url },
  projects: [
    { name: 'iphone', use: { ...devices['iPhone 15'] } },
    // The WebKit test browser cannot run offline storage on every computer, so Chromium covers that.
    { name: 'offline', use: { ...devices['Pixel 7'] }, testMatch: 'offline.spec.ts' },
  ],
  webServer: { command: 'npm run preview -- --port 4173 --strictPort', url, reuseExistingServer: false },
});
