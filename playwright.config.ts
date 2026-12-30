import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:5192';

// Touch swipes use the Chromium DevTools protocol.
const touchTests = '**/touch.spec.ts';

export default defineConfig({
  testDir: './e2e',
  use: { baseURL },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium', channel: process.env.E2E_CHANNEL } },
    { name: 'firefox', use: { browserName: 'firefox' }, testIgnore: touchTests },
    { name: 'webkit', use: { browserName: 'webkit' }, testIgnore: touchTests },
  ],
  webServer: {
    command:
      'node node_modules/vite/bin/vite.js . --mode demo --host 127.0.0.1 --port 5192 --strictPort',
    url: baseURL + '/demo/',
  },
});
