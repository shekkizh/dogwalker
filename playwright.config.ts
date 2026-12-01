import { defineConfig } from '@playwright/test';

const production = Boolean(
  process.env.CI || process.env.WILLOWBROOK_E2E_PRODUCTION,
);
const url = production ? 'http://127.0.0.1:4184' : 'http://localhost:4181';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60000,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: url,
    headless: true,
    viewport: { width: 1280, height: 800 },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: production
      ? 'npm start -- --local --port 4184 --inspector-port 9334 --ip 127.0.0.1'
      : 'npm run dev -- --port 4181',
    url,
    timeout: 90000,
    reuseExistingServer: !process.env.CI,
    env: {
      WRANGLER_SEND_METRICS: 'false',
      WRANGLER_LOG_PATH: '.wrangler/logs',
    },
  },
});
