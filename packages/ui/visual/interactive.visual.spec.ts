import { expect, test } from '@playwright/test';

const INTERACTIVE_VISUAL_CASES = [
  { storyId: 'interactive-dialog--open-preview', snapshot: 'interactive-dialog' },
  { storyId: 'interactive-drawer--open-preview', snapshot: 'interactive-drawer' },
  { storyId: 'interactive-tabs--automatic-activation', snapshot: 'interactive-tabs' },
  { storyId: 'interactive-combobox--open-suggestions', snapshot: 'interactive-combobox' },
  { storyId: 'interactive-carousel--horizontal-track', snapshot: 'interactive-carousel' },
] as const;

const THEMES = ['light', 'dark'] as const;

for (const visualCase of INTERACTIVE_VISUAL_CASES) {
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

for (const theme of THEMES) {
  test(`interactive-dropdown-open (${theme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await page.goto(
      `/iframe.html?id=interactive-dropdown--default&viewMode=story&globals=theme:${theme}`,
      { waitUntil: 'networkidle' },
    );

    const root = page.locator('#storybook-root');
    await expect(root).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await page.evaluate(() => document.fonts.ready);

    const trigger = page.getByRole('button', { name: /Sort catalog/ });
    await expect(trigger).toBeVisible();
    await trigger.click();
    await expect(page.getByRole('listbox', { name: 'Sort catalog' })).toBeVisible();

    await expect(page).toHaveScreenshot(`interactive-dropdown-open-${theme}.png`, {
      fullPage: true,
    });
  });
}
