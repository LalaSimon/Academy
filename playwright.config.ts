import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false, // serial — tests share DB state
  forbidOnly: !!process.env.CI,
  // Ponowienie daje trace do diagnozy, ale test niestabilny i tak wywraca CI —
  // zielony po powtórce ukrywał prawdziwe wyścigi.
  retries: process.env.CI ? 1 : 0,
  failOnFlakyTests: !!process.env.CI,
  workers: 1,
  reporter: process.env.CI ? 'github' : 'html',

  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:5173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },

  projects: [
    // Seeds DB before all tests
    {
      name: 'setup',
      testMatch: /global\.setup\.ts/,
    },
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      dependencies: ['setup'],
    },
  ],

  webServer: process.env.CI
    ? undefined
    : {
        command: 'npm run dev --workspace=apps/web',
        url: 'http://localhost:5173',
        reuseExistingServer: true,
      },
});
