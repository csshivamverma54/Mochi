import { defineConfig } from '@playwright/test'
const executablePath = process.env.MOCHI_CHROME_PATH
export default defineConfig({
  testDir: './tests',
  timeout: 90000,
  testMatch: '**/*.spec.js',
  use: {
    baseURL: 'http://127.0.0.1:4371',
    ...(executablePath || process.env.MOCHI_PLAYWRIGHT_CHROMIUM === '1' ? {} : { channel: 'chrome' }),
    launchOptions: {
      ...(executablePath ? { executablePath } : {}),
      args: ['--enable-unsafe-swiftshader'],
    },
  },
  globalSetup: './tests/server.js',
})
