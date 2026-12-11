import { defineConfig } from '@playwright/test'

/** The specs mock every /api call, so they need no network and run against any build (dev or production). */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: [['list']],
  use: { baseURL: process.env.PULSE_URL ?? 'http://localhost:3100', channel: process.env.CI ? undefined : 'chrome', viewport: { width: 1280, height: 800 } },
})
