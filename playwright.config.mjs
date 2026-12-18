import { defineConfig } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const database = join(mkdtempSync(join(tmpdir(), 'slotly-e2e-')), 'workspace.sqlite');
const port = 4315;

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:' + port,
    viewport: { width: 1440, height: 1000 },
    trace: 'retain-on-failure',
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
      ? {
          executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
          args: ['--no-sandbox', '--disable-dev-shm-usage'],
        }
      : {},
  },
  webServer: {
    command: 'npm run build && node server/index.mjs --demo',
    url: 'http://127.0.0.1:' + port + '/api/health',
    env: {
      PORT: String(port),
      HOST: '127.0.0.1',
      SLOTLY_DB_PATH: database,
      SLOTLY_SECURE_COOKIES: 'false',
    },
    reuseExistingServer: false,
    timeout: 120000,
  },
});
