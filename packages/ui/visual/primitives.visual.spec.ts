import { expect, test } from '@playwright/test';

const PRIMITIVE_VISUAL_CASES = [
  { storyId: 'primitives-button--variants', snapshot: 'primitive-button-variants' },
  { storyId: 'primitives-button--sizes-and-states', snapshot: 'primitive-button-states' },
  { storyId: 'primitives-iconbutton--variants-and-sizes', snapshot: 'primitive-icon-button' },
  { storyId: 'primitives-badge--tones', snapshot: 'primitive-badge-tones' },
  { storyId: 'primitives-alert--tones', snapshot: 'primitive-alert-tones' },
  { storyId: 'primitives-card--compound', snapshot: 'primitive-card-compound' },
  { storyId: 'primitives-input--field-states', snapshot: 'primitive-input-fields' },
  { storyId: 'primitives-select--states', snapshot: 'primitive-select-states' },
  { storyId: 'primitives-skeleton--shapes-and-card', snapshot: 'primitive-skeleton-card' },
] as const;

const THEMES = ['light', 'dark'] as const;

for (const visualCase of PRIMITIVE_VISUAL_CASES) {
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
