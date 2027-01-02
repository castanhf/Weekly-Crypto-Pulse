import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.PORT ?? 3000);
// Lets the tests open a real confirmation link. Never a production value.
process.env.SIGNUP_TOKEN_SECRET ??= 'e2e-only-secret-e2e-only-secret-0000';

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    trace: 'on-first-retry'
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] }
    }
  ],
  webServer: {
    command: 'npm run build && npm run start -- --port 3000',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000
  }
});
