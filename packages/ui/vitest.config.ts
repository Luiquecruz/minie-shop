import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

const currentDir = dirname(fileURLToPath(import.meta.url));
const configDir = resolve(currentDir, '.storybook');
// Storybook's UI Testing widget sets VITEST_STORYBOOK=true and renames every storybookTest()
// project for the same configDir to `storybook:<configDir>`. Omit the second theme project in
// UI mode to avoid a duplicate project-name error while keeping dual-theme CLI/CI runs intact.
const isStorybookUi = process.env.VITEST_STORYBOOK === 'true';

export default defineConfig({
  test: {
    coverage: {
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.stories.{ts,tsx}',
        'src/**/*.test.{ts,tsx}',
        'src/stories/**',
        'src/**/index.ts',
        'src/**/*.d.ts',
      ],
    },
    projects: [
      {
        test: {
          name: 'unit',
          environment: 'node',
          include: ['src/**/*.test.{ts,tsx}'],
        },
      },
      {
        plugins: [
          react(),
          tailwindcss(),
          storybookTest({
            configDir,
            initialGlobals: { theme: 'light' },
          }),
        ],
        test: {
          name: 'storybook-light',
          browser: {
            enabled: true,
            headless: true,
            provider: playwright({}),
            instances: [{ browser: 'chromium' }],
          },
        },
      },
      ...(isStorybookUi
        ? []
        : [
            {
              plugins: [
                react(),
                tailwindcss(),
                storybookTest({
                  configDir,
                  initialGlobals: { theme: 'dark' },
                }),
              ],
              test: {
                name: 'storybook-dark',
                browser: {
                  enabled: true,
                  headless: true,
                  provider: playwright({}),
                  instances: [{ browser: 'chromium' }],
                },
              },
            },
          ]),
    ],
  },
});
