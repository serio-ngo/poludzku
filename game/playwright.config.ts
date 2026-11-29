import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  timeout: 120_000,
  reporter: [['line']],
  webServer: { command: 'npm run dev', cwd: '..', url: 'http://localhost:4321/game/1', reuseExistingServer: true, timeout: 180_000 },
  use: { baseURL: process.env.GAME_URL ?? 'http://localhost:4321', reducedMotion: 'reduce' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
  ],
})
