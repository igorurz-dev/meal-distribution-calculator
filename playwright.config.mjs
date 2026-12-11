import { defineConfig, devices } from '@playwright/test';

const production = process.env.GALLEY_BASE_URL;
const local = 'http://127.0.0.1:4198/';
export default defineConfig({
  testDir: './tests',
  testMatch: 'interface.spec.mjs',
  timeout: 150_000,
  use: { baseURL: production || local },
  webServer: production ? undefined : {
    command: 'python -m http.server 4198 --bind 127.0.0.1 --directory dist',
    url: local,
  },
  projects: [
    { name: 'Android', use: { ...devices['Pixel 7'] } },
    { name: 'iPhone', use: { ...devices['iPhone 14'], viewport: devices['iPhone 14'].screen } },
    { name: 'iPhone Safari', use: { ...devices['iPhone 14'] } },
    { name: 'iPad', use: { ...devices['iPad Mini'] } },
    { name: 'Desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'Compact', use: { ...devices['Pixel 7'], viewport: { width: 320, height: 680 }, deviceScaleFactor: 1 } },
  ],
});
