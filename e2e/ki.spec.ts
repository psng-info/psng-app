import { expect, test } from '@playwright/test';

// „Mit Claude verarbeiten“ im Demo-Modus: der Vorschlag kommt aus mockPlan, ohne Netzwerk.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 10, 26, 10, 0));
});

test('Klickpfad: vormerken, Vorschau, abwählen, übernehmen, Rückgängig', async ({ page }) => {
  await page.goto('/#/todos/alle');
  const detail = page.getByRole('complementary', { name: 'Detail' });
  await page.locator('[data-todo-id="T116"] [data-todo-open]').click();
  await expect(detail.getByText('T116', { exact: true })).toBeVisible();
  await expect(detail.getByRole('button', { name: 'Für Claude vormerken' })).toHaveCount(0);

  await page.goto('/#/einstellungen');
  const aiSwitch = page.getByRole('switch', { name: 'KI-Funktionen' });
  await expect(aiSwitch).not.toBeChecked();
  await aiSwitch.click();
  await expect(aiSwitch).toBeChecked();
  await page.reload();
  await expect(page.getByRole('switch', { name: 'KI-Funktionen' })).toBeChecked();

  await page.goto('/#/todos/alle');
  const bar = page.getByRole('region', { name: 'Vorgemerkt für Claude' });
  await expect(bar).toHaveCount(0);

  const queue = async (id: string, text: string) => {
    await page.locator(`[data-todo-id="${id}"] [data-todo-open]`).click();
    // Erst tippen, wenn das Detail wirklich zu diesem To-do gehört.
    await expect(detail.getByText(id, { exact: true })).toBeVisible();
    await detail.getByLabel('Neue Notiz').fill(text);
    await detail.getByRole('button', { name: 'Für Claude vormerken' }).click();
    await expect(detail.getByText('Vorgemerkt für Claude')).toBeVisible();
    await expect(detail.getByLabel('Neue Notiz')).toHaveValue('');
  };
  await queue('T116', 'ist erledigt');
  await queue('T104', 'Rückmeldung kam gestern');
  await expect(bar.getByText('2 To-dos')).toBeVisible();

  // Vorschau: zwei Änderungen, eine abwählen. Geschrieben ist noch nichts.
  await bar.getByRole('button', { name: 'Mit Claude verarbeiten' }).click();
  const review = page.getByRole('dialog', { name: 'Vorschlag von Claude' });
  await expect(review.getByRole('checkbox')).toHaveCount(2);
  await expect(review.getByText('Wird angehängt:')).toHaveCount(2);
  await review.getByRole('checkbox', { name: /T104/ }).click();
  await review.getByRole('button', { name: 'Übernehmen (1)' }).click();
  await expect(review).toHaveCount(0);

  // Nur T116 ist geschrieben, T104 bleibt vorgemerkt.
  await expect(page.getByText(/Änderung(en)? gespeichert/)).toBeVisible();
  await expect(bar.getByText('1 To-do', { exact: true })).toBeVisible();
  await page.locator('[data-todo-id="T104"] [data-todo-open]').click();
  await expect(detail.getByText('Vorgemerkt für Claude')).toBeVisible();
  await expect(detail.getByText(/26\.11\.2026.*Rückmeldung/)).toHaveCount(0);

  // Rückgängig: Sheet wie vorher, die Notiz ist wieder vorgemerkt.
  await page.getByRole('button', { name: 'Rückgängig', exact: true }).click();
  await expect(page.getByText('Änderungen zurückgenommen')).toBeVisible();
  await expect(bar.getByText('2 To-dos')).toBeVisible();
});
