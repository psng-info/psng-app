import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  // Die Demo-Daten gehen von heute = 26.11.2026 aus. Der Demo-Nutzer hat die Rolle bpsa.
  await page.clock.setFixedTime(new Date(2026, 10, 26, 10, 0));
  await page.goto('/#/talks');
  await expect(page.getByRole('link', { name: 'BPSA' }).first()).toBeVisible();
  await page.getByRole('link', { name: 'BPSA' }).first().click();
  await expect(page.getByRole('heading', { name: 'BPSA', level: 2 })).toBeVisible();
});

test('Karten mit Verknüpft-Badge zeigen Titel und Status der Gegenseite', async ({ page }) => {
  const card = page.getByRole('article', { name: /B01/ });
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: /T52/ }).click();
  await expect(card.getByRole('status').filter({ hasText: 'Beispiel-To-do T52' })).toContainText(
    'läuft',
  );
  const missing = page.getByRole('article', { name: /B02/ });
  await missing.getByRole('button', { name: /T999/ }).click();
  await expect(missing.getByText('ID nicht gefunden', { exact: false }).last()).toBeVisible();
});

test('Standard zeigt offen und läuft, Filter Kontext funktioniert', async ({ page }) => {
  await expect(page.getByRole('article')).toHaveCount(3);
  await page.getByLabel('Kontext').selectOption('PSNG');
  await expect(page.getByRole('article')).toHaveCount(1);
  await expect(page.getByRole('article', { name: /B03/ })).toBeVisible();
  await page.getByRole('button', { name: 'Filter entfernen: Kontext: PSNG' }).click();
  await expect(page.getByRole('article')).toHaveCount(3);
  await page.getByLabel('Status').selectOption('alle');
  await expect(page.getByRole('article')).toHaveCount(6);
});

test('read-only: kein Abhaken, keine Notiz, kein neues To-do, Sheet-Link', async ({ page }) => {
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Notiz/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Neues To-do' })).toHaveCount(0);
  const link = page.getByRole('link', { name: /Im Sheet bearbeiten/ });
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', /noopener/);
  await expect(link).toHaveAttribute('href', /docs\.google\.com\/spreadsheets\/d\/.+\/edit$/);
});

test('PSNG-To-dos zeigen die Verknüpfung zurück (Rolle bpsa)', async ({ page }) => {
  await page.goto('/#/todos');
  await expect(page.getByRole('heading', { name: 'Lage' })).toBeVisible();
  await page.getByRole('searchbox', { name: 'Suche' }).fill('T52');
  const card = page.getByRole('article', { name: /T52/ });
  await expect(card.getByRole('button', { name: /B01/ })).toBeVisible();
});
