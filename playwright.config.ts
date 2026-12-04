import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  timeout: 60_000,
  use: {
    baseURL: 'http://127.0.0.1:4181/blockmatte/',
    viewport: { width: 1024, height: 768 },
    browserName: 'chromium',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
  },
  webServer: [
    {
      command: 'npm run preview -- --host 127.0.0.1 --port 4181 --strictPort',
      url: 'http://127.0.0.1:4181/blockmatte/',
      env: { BASE_PATH: '/blockmatte/' },
    },
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 4182 --strictPort',
      url: 'http://127.0.0.1:4182/',
      env: { BASE_PATH: '/' },
    },
  ],
});
