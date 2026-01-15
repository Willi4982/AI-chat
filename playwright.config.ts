import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 120000,
  expect: {
    timeout: 20000
  },
  fullyParallel: false,
  use: {
    baseURL: 'http://localhost:3001'
  },
  webServer: {
    command: 'bun --bun next build && bun --bun next start -p 3001',
    port: 3001,
    reuseExistingServer: !process.env.CI,
    env: {
      ...process.env,
      E2E_FORCE_TOOLCHOICE: '1'
    }
  }
});
