import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  // Die Demo-Daten gehen von heute = 26.11.2026 aus. Der Demo-Nutzer hat die Rolle koordination.
  await page.clock.setFixedTime(new Date(2026, 10, 26, 10, 0));
});

test('Zeitstrahl: Punkt öffnen, schließen, Filter setzen und zurücksetzen', async ({ page }) => {
  await page.goto('/#/todos');
  await page.getByRole('link', { name: 'Timeline' }).first().click();
  await expect(page.getByRole('heading', { name: 'Timeline', level: 1 })).toBeVisible();
  await expect(page.getByText(/^Eng wird es: /)).toBeVisible();

  await page.getByRole('button', { name: /^Beispiel: Budgetplan, / }).click();
  const detail = page.getByRole('complementary', { name: 'Detail' });
  await expect(detail.getByRole('heading', { name: 'Beispiel: Budgetplan' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(detail).toHaveCount(0);

  await expect(page.getByRole('region', { name: 'Team Dynamics' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Team Dynamics', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Team Dynamics' })).toBeVisible();
  await page.getByRole('button', { name: 'Finanzen', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Beispiel: Budgetplan, / })).toHaveCount(0);
  await page.getByRole('button', { name: 'Filter zurücksetzen' }).click();
  await expect(page.getByRole('button', { name: /^Beispiel: Budgetplan, / })).toBeVisible();
});

test('Talk im Zeitstrahl führt zum Talk', async ({ page }) => {
  await page.goto('/#/timeline');
  await page.getByRole('region', { name: 'Lectures' }).getByRole('button').first().click();
  await page.getByRole('link', { name: 'Talk öffnen' }).click();
  await expect(page).toHaveURL(/#\/talks\/.+/);
});

test('Handy: Kommendes zuerst, frühere Monate auf Klick, Detail als Sheet', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/#/timeline');
  await expect(page.getByRole('heading', { name: 'Januar 2027' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'April 2025' })).toHaveCount(0);
  await page.getByRole('button', { name: /^Frühere Monate zeigen/ }).click();
  await expect(page.getByRole('heading', { name: 'April 2025' })).toBeVisible();
  await page.getByRole('button', { name: /Beispiel: Budgetplan/ }).click();
  await expect(page.getByRole('dialog')).toContainText('Finanzen');
});

test('Wege: Abzweigungen unter dem Zeitstrahl, Schritt öffnet Detail', async ({ page }) => {
  await page.goto('/#/timeline');
  await expect(page.getByRole('heading', { name: 'Wege ab Juli 2027' })).toBeVisible();
  const path = page.getByRole('region', { name: 'Weg A: Verein mit Vorstand' });
  await path.getByRole('button', { name: /^Beispiel: Vorstand wählen, / }).click();
  await expect(page.getByRole('complementary', { name: 'Detail' })).toContainText(
    'Weg A: Verein mit Vorstand',
  );
});

test('Detail verdeckt den gewählten Punkt nicht', async ({ page }) => {
  await page.goto('/#/timeline');
  const point = page.getByRole('region', { name: 'Website und IT' }).getByRole('button').first();
  await point.click();
  const detail = page.getByRole('complementary', { name: 'Detail' });
  await expect(detail).toBeVisible();
  await expect
    .poll(async () => {
      const [a, b] = [await point.boundingBox(), await detail.boundingBox()];
      return !!a && !!b && a.y >= 0 && a.y + a.height <= b.y;
    })
    .toBe(true);
});

test('Detail: Quellen und Notiz sind Links, Bereich grenzt ein', async ({ page }) => {
  await page.goto('/#/timeline');
  await page.getByRole('button', { name: /^Beispiel: Budgetplan, / }).click();
  const detail = page.getByRole('complementary', { name: 'Detail' });
  await expect(detail.getByRole('link', { name: /^Meeting-Protokoll #001/ })).toHaveAttribute(
    'href',
    'https://example.org/protokoll',
  );
  await detail.getByRole('button', { name: 'Nur Finanzen zeigen' }).click();
  await expect(page.getByRole('region', { name: 'Finanzen' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Events' })).toHaveCount(0);
  await detail.getByRole('link', { name: 'T52' }).click();
  await expect(page).toHaveURL(/#\/todos\/alle\/T52$/);
});
