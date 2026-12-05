import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  // Die Demo-Daten gehen von heute = 26.11.2026 aus. Der Demo-Nutzer hat die Rolle bpsa.
  await page.clock.setFixedTime(new Date(2026, 10, 26, 10, 0));
  await page.goto('/#/talks');
  await expect(page.getByRole('link', { name: 'BPSA' }).first()).toBeVisible();
  await page.getByRole('link', { name: 'BPSA' }).first().click();
  await expect(page.getByRole('heading', { name: 'BPSA', level: 1 })).toBeVisible();
});

const rows = (page: Page) => page.locator('li[data-todo-id]');

test('Zeilen mit Verknüpfung öffnen das Detail und führen zum PSNG-To-do', async ({ page }) => {
  const row = page.locator('li[data-todo-id="B01"]');
  await expect(row).toBeVisible();
  await expect(row).toContainText('T52');
  await row.getByRole('button').click();
  const detail = page.getByRole('complementary', { name: 'Detail' });
  await expect(detail.getByRole('heading', { level: 3 })).toBeVisible();
  await detail.getByRole('button', { name: /T52/ }).click();
  await expect(page).toHaveURL(/#\/todos\/alle\/T52$/);
});

test('Standard zeigt offen und läuft, Filter Kontext funktioniert', async ({ page }) => {
  await expect(rows(page)).toHaveCount(3);
  await page.getByLabel('Kontext').selectOption('PSNG');
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).filter({ hasText: 'B03' })).toBeVisible();
  await page.getByRole('button', { name: 'Filter zurücksetzen' }).first().click();
  await expect(rows(page)).toHaveCount(3);
  await page.getByLabel('Status').selectOption('alle');
  await expect(rows(page)).toHaveCount(6);
});

test('read-only: kein Abhaken, keine Notiz, kein neues To-do, Sheet-Link', async ({ page }) => {
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await rows(page).first().getByRole('button').click();
  await expect(page.getByRole('button', { name: /Notiz/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Neues To-do' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Abhaken/ })).toHaveCount(0);
  const link = page.getByRole('link', { name: /Im Sheet bearbeiten/ });
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', /noopener/);
  await expect(link).toHaveAttribute('href', /docs\.google\.com\/spreadsheets\/d\/.+\/edit$/);
});

test('PSNG-To-dos zeigen die Verknüpfung zurück (Rolle bpsa)', async ({ page }) => {
  await page.goto('/#/todos/alle/T52');
  const detail = page.getByRole('complementary', { name: 'Detail' });
  await expect(detail.getByRole('button', { name: /B01/ })).toBeVisible();
  await expect(page.locator('[data-todo-id="T52"]')).toContainText('B01');
});
