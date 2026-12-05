import { expect, test } from '@playwright/test';

test('Feedback: aus der Hilfe öffnen, prüfen, absenden, Dank-Hinweis', async ({ page }) => {
  await page.goto('/#/hilfe');
  await page.getByRole('button', { name: 'Feedback geben' }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Feedback geben' })).toBeVisible();
  // Name ist mit dem Namen aus Zugang vorausgefüllt.
  await expect(dialog.getByLabel('Name')).toHaveValue('Demo');

  // Ohne Text keine Absendung.
  await dialog.getByRole('button', { name: 'Absenden' }).click();
  await expect(dialog.getByRole('alert')).toContainText('mindestens eines der drei Textfelder');

  await dialog.getByRole('radio', { name: /4\s*Gut/ }).check();
  await dialog.getByLabel('Was hilft dir?').fill('Alles an einem Ort');
  await dialog.getByRole('button', { name: 'Absenden' }).click();

  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByRole('status').filter({ hasText: 'Danke für dein Feedback' }),
  ).toBeVisible();
});

test('Logo führt zur Startseite', async ({ page }) => {
  await page.goto('/#/hilfe');
  await page.getByRole('link', { name: 'Zur Startseite' }).first().click();
  await expect(page).toHaveURL(/#\/todos$/);
});

test('PSNG intern: dritter Hauptbereich in der Hilfe', async ({ page }) => {
  await page.goto('/#/hilfe');
  await page.getByRole('heading', { level: 2, name: 'PSNG intern' }).click();
  await expect(page.getByRole('heading', { level: 3, name: 'Ablagen im Drive' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Lecture Series (neuer Tab)' })).toBeVisible();
});
