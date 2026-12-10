import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests against running servers (API on 8080 + Vite on 5173, or the production container with
 * BASE_URL=http://localhost:8081). Start them first; see docs/TEST_PLAN.md.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:5173',
    headless: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
