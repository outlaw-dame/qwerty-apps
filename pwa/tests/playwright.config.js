import { defineConfig } from '@playwright/test';

const PORT = 8099;

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.js',
  timeout: 45000,
  retries: 0,
  workers: 2,
  reporter: [['list']],
  use: { baseURL: 'http://127.0.0.1:' + PORT, viewport: { width: 420, height: 900 } },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: { command: 'node static-server.mjs', env: { PORT: String(PORT) }, url: 'http://127.0.0.1:' + PORT + '/Onboarding.dc.html', reuseExistingServer: true, timeout: 20000 }
});
