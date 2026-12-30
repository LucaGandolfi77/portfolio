/* Gruccia in WebKit, the engine of Safari: the shared configuration only runs Chromium. */
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e', testMatch: 'guardaroba.spec.mjs', workers: 1, expect: { timeout: 8000 }, reporter: [['list']],
  use: { baseURL: 'http://127.0.0.1:4174', screenshot: 'only-on-failure' },
  webServer: { command: 'node serve.mjs', env: { PORT: '4174' }, url: 'http://127.0.0.1:4174/projects/guardaroba/', reuseExistingServer: false, timeout: 20000 },
  projects: [{ name: 'webkit-phone', use: { ...devices['iPhone 13'] } }, { name: 'webkit-desktop', use: { ...devices['Desktop Safari'] } }],
});
