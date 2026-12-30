/* Gruccia in WebKit, the engine of Safari: the shared configuration only runs Chromium.
   From tools/quality: node_modules/.bin/playwright test -c ../../projects/guardaroba/tests/webkit.config.mjs */
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const QUALITY = resolve(dirname(fileURLToPath(import.meta.url)), '../../../tools/quality');
export default {
  testDir: resolve(QUALITY, 'e2e'), outputDir: resolve(QUALITY, 'test-results/webkit'), testMatch: 'guardaroba.spec.mjs', workers: 1, expect: { timeout: 8000 }, reporter: [['list']],
  use: { baseURL: 'http://127.0.0.1:4174', browserName: 'webkit', screenshot: 'only-on-failure' },
  webServer: { command: 'node serve.mjs', cwd: QUALITY, env: { PORT: '4174' }, url: 'http://127.0.0.1:4174/projects/guardaroba/', reuseExistingServer: false, timeout: 20000 },
  projects: [{ name: 'webkit-phone', use: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'it-IT' } }, { name: 'webkit-desktop', use: { viewport: { width: 1280, height: 800 }, locale: 'en-GB' } }],
};
