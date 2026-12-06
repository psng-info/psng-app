import { expect, test } from '@playwright/test';

// Im Demo-Modus erscheint der Willkommen-Screen nur mit ?welcome.
test('Willkommen: Esc überspringt den Screen', async ({ page }) => {
  await page.goto('/?welcome#/todos');
  const welcome = page.getByRole('status').filter({ hasText: 'Willkommen,' });
  await expect(welcome).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(welcome).toHaveCount(0);
});

test('Willkommen: verschwindet nach wenigen Sekunden von selbst', async ({ page }) => {
  await page.goto('/?welcome#/todos');
  const welcome = page.getByRole('status').filter({ hasText: 'Willkommen,' });
  await expect(welcome).toBeVisible();
  await expect(welcome).toHaveCount(0, { timeout: 5000 });
});
