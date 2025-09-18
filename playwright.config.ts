import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  testMatch: /.*\.(spec|test|e2e)\.[jt]s/,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  use: {
    trace: 'on-first-retry',
    video: 'retain-on-failure',
    screenshot: 'only-on-failure',
    baseURL: 'http://localhost:4173',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    // WebKit can be added later; FLV playback is stubbed via plugin loads only
  ],
  webServer: [
    {
      command: 'npm run demo:build && npm run demo:preview',
      url: 'http://localhost:4173',
      reuseExistingServer: true,
      timeout: 120_000,
    },
  ],
});
