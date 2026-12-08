import { defineConfig, devices } from '@playwright/test'

/**
 * Offline behaviour needs the PRODUCTION build: the service worker is only registered there.
 * Run with `pnpm test:e2e:offline` (builds first).
 */
export default defineConfig({
  testDir: './apps/web/e2e',
  testMatch: '**/*.prod.spec.ts',
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:3006', trace: 'on-first-retry' },
  projects: [{ name: 'Desktop Chrome (production)', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'pnpm --filter web build && pnpm --filter web exec next start -p 3006',
    url: 'http://localhost:3006',
    reuseExistingServer: !process.env.CI,
    timeout: 300 * 1000,
  },
})
