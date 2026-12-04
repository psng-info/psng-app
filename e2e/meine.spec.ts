import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  // Die Demo-Daten gehen von heute = 26.11.2026 aus. Der Demo-Nutzer hat u. a. die Rollen admin und bpsa.
  await page.clock.setFixedTime(new Date(2026, 10, 26, 10, 0));
});

test('Startseite ist „Meine“, auch bei unbekannter Route', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Meine To-dos', level: 2 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Meine', exact: true }).first()).toHaveAttribute(
    'aria-current',
    'page',
  );
  await page.goto('/#/gibtsnicht');
  await expect(page.getByRole('heading', { name: 'Meine To-dos', level: 2 })).toBeVisible();
});

test('BPSA-Karte steht eingerückt unter ihrer verknüpften PSNG-Karte', async ({ page }) => {
  await page.goto('/#/meine');
  const parent = page.getByRole('article', { name: /^T116 / });
  await expect(parent).toBeVisible();
  const nested = page.getByRole('list', { name: 'Verknüpfte BPSA-To-dos zu T116' });
  await expect(nested.getByRole('article', { name: /^B02 / })).toBeVisible();
  // Nicht zusätzlich separat.
  await expect(page.getByRole('article', { name: /^B02 / })).toHaveCount(1);
  // Link zur Detailansicht, wo man abhaken kann; die Karte selbst ist nur lesbar.
  await expect(page.getByRole('checkbox', { name: /Als erledigt markieren/ })).toHaveCount(0);
  await page.getByRole('link', { name: /In To-dos öffnen und abhaken: T116/ }).click();
  await expect(page).toHaveURL(/#\/todos\/T116$/);
  await expect(page.getByRole('article', { name: /^T116 / })).toBeVisible();
});

test('„Ansicht als“ eine Person ohne BPSA-Rolle zeigt keine BPSA-Karten', async ({ page }) => {
  await page.goto('/#/meine');
  await expect(page.getByRole('article', { name: /^B\d+ / }).first()).toBeVisible();
  await page.getByLabel('Ansicht als').selectOption('Meta Beispiel');
  await expect(page.getByText('Du siehst die To-dos von Meta Beispiel')).toBeVisible();
  await expect(page.getByRole('article', { name: /^T99 / })).toBeVisible();
  await expect(page.getByRole('article', { name: /^B\d+ / })).toHaveCount(0);
  // Der BPSA-Tab richtet sich weiter nach der echten Anmeldung.
  await expect(page.getByRole('link', { name: 'BPSA' }).first()).toBeVisible();
  await page.getByLabel('Ansicht als').selectOption('Demo');
  await expect(page.getByRole('article', { name: /^B\d+ / }).first()).toBeVisible();
});

test('Schalter „auch geparkt“ blendet geparkte To-dos ein', async ({ page }) => {
  await page.goto('/#/meine');
  await expect(page.getByRole('article', { name: /^T116 / })).toBeVisible();
  await expect(page.getByRole('article', { name: /^T18 / })).toHaveCount(0);
  await page.getByLabel('auch geparkt').check();
  await expect(page.getByRole('article', { name: /^T18 / })).toBeVisible();
  await page.getByLabel('auch geparkt').uncheck();
  await expect(page.getByRole('article', { name: /^T18 / })).toHaveCount(0);
});
