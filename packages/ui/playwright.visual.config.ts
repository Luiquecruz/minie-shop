import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.STORYBOOK_VISUAL_PORT ?? '6007');
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './visual',
  testMatch: '**/*.visual.spec.ts',
  snapshotPathTemplate: '{testDir}/__snapshots__/{arg}{ext}',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: [['list']],
  expect: {
    toHaveScreenshot: {
      animations: 'disabled',
      maxDiffPixelRatio: 0.005,
    },
  },
  use: {
    baseURL,
    viewport: { width: 1280, height: 900 },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
    trace: 'off',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } },
    },
  ],
  webServer: {
    command: 'node scripts/serve-storybook-static.mjs',
    url: `${baseURL}/index.json`,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
