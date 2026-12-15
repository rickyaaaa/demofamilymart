import { defineConfig } from '@playwright/test';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
const port = process.env.PITCH_PORT || '3210';
const baseURL = 'http://127.0.0.1:' + port;
const mysqlMode = process.env.PITCH_MYSQL === '1';
export default defineConfig({
  testDir: './tests',
  workers: 1,
  fullyParallel: false,
  timeout: 90000,
  use: {
    baseURL,
    browserName: 'chromium',
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
    ...(process.env.PITCH_BROWSER
      ? { launchOptions: { executablePath: process.env.PITCH_BROWSER } }
      : {}),
  },
  webServer: {
    command: 'node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port ' + port,
    url: baseURL,
    timeout: 60000,
    reuseExistingServer: false,
    env: {
      APP_MODE: mysqlMode ? 'mysql' : 'local',
      APP_PUBLIC_URL: baseURL,
      LOCAL_DATA_DIR: path.resolve('.demo', 'playwright-' + randomUUID()),
      APP_SECRET: 'isolated-automated-demo-session-signing-secret',
      DEMO_ADMIN_EMAIL: 'admin@familymart.demo',
      DEMO_ADMIN_PASSWORD: 'FamilyMart-QA-Only-2026!',
      DEMO_PRESENTER_EMAIL: 'presenter@familymart.demo',
      DEMO_PRESENTER_PASSWORD: 'FamilyMart-Presenter-QA-2026!',
      DEMO_VIEWER_EMAIL: 'viewer@familymart.demo',
      DEMO_VIEWER_PASSWORD: 'FamilyMart-Viewer-QA-2026!',
    },
  },
});
