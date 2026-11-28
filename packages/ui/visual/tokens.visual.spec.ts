import { expect, test } from '@playwright/test';

const VISUAL_CASES = [
  { storyId: 'foundations-tokens--colors', snapshot: 'tokens-colors' },
  { storyId: 'foundations-tokens--status-scales', snapshot: 'tokens-status' },
  { storyId: 'foundations-tokens--skeletons', snapshot: 'tokens-skeletons' },
  { storyId: 'foundations-tokens--elevation-and-layout', snapshot: 'tokens-elevation' },
  { storyId: 'foundations-tokens--typography', snapshot: 'tokens-typography' },
] as const;

const THEMES = ['light', 'dark'] as const;

for (const visualCase of VISUAL_CASES) {
  for (const theme of THEMES) {
    test(`${visualCase.snapshot} (${theme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto(
        `/iframe.html?id=${visualCase.storyId}&viewMode=story&globals=theme:${theme}`,
        { waitUntil: 'networkidle' },
      );

      const root = page.locator('#storybook-root');
      await expect(root).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await page.evaluate(() => document.fonts.ready);

      await expect(page).toHaveScreenshot(`${visualCase.snapshot}-${theme}.png`, {
        fullPage: true,
      });
    });
  }
}
