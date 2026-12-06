import { expect, test, type Page } from '@playwright/test';

const personRow = (page: Page, name: string | RegExp) =>
  page.getByRole('region', { name: 'Personen' }).getByRole('button', { name });
const detail = (page: Page) => page.getByRole('complementary', { name: 'Detail' });

test.describe('Kandidat:innen (Demo)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/#/kandidaten');
    await expect(page.getByRole('heading', { name: 'Kandidat:innen', level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Pipeline' })).toBeVisible();
  });

  test('Pipeline-Zahl filtert die Personenliste', async ({ page }) => {
    const anselm = personRow(page, /Anselm Rieder/);
    await expect(anselm).toBeVisible();
    await page
      .getByRole('group', { name: 'Pipeline nach Status' })
      .getByRole('button', { name: /Review/, pressed: false })
      .first()
      .click();
    await expect(personRow(page, /Konstantin Fehr/)).toBeVisible();
    await expect(anselm).toHaveCount(0);
    await page.getByRole('button', { name: 'Alle zurücksetzen' }).click();
    await expect(anselm).toBeVisible();
  });

  test('Kontaktdaten erst nach Klick sichtbar', async ({ page }) => {
    await personRow(page, /Anselm Rieder/).click();
    await expect(page.locator('body')).not.toContainText('example.org');
    await detail(page).getByRole('button', { name: 'Kontakt anzeigen' }).click();
    await expect(detail(page).getByText('anselm.rieder@example.org')).toBeVisible();
    await detail(page).getByRole('button', { name: 'Kontakt verbergen' }).click();
    await expect(page.locator('body')).not.toContainText('example.org');
  });

  test('Checklisten-Schritt abhaken schreibt und aktualisiert den Fortschritt', async ({
    page,
  }) => {
    await personRow(page, /Marlene Oswald/).click();
    const card = detail(page);
    const box = card.getByRole('checkbox', { name: /Aufgabe \/ Projekt vereinbart/ });
    await expect(box).not.toBeChecked();
    await box.click();
    await expect(box).toBeChecked();
    await expect(card.getByText(/Nächster Schritt: Regelmäßige Check-ins/)).toBeVisible();
  });

  test('Status per Bottom-Sheet ändern', async ({ page }) => {
    await personRow(page, /Marlene Oswald/).click();
    await detail(page).getByRole('button', { name: 'Status ändern' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Review', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(detail(page).getByText('Review', { exact: true }).first()).toBeVisible();
  });

  test('Notiz hinzufügen: erscheint oben in der Liste, Feld wird geleert', async ({ page }) => {
    await personRow(page, /Anselm Rieder/).click();
    const card = detail(page);
    const notes = card.getByRole('region', { name: 'Notizen' });
    await expect(notes.getByText('Ergebnis: aufgenommen')).toBeVisible();
    await expect(notes.getByRole('listitem')).toHaveCount(3);
    await notes.getByRole('button', { name: /Alle \d+ Notizen zeigen/ }).click();
    await expect(notes.getByRole('listitem')).toHaveCount(6);

    const field = notes.getByLabel('Neue Notiz');
    const save = notes.getByRole('button', { name: 'Notiz speichern' });
    await expect(save).toBeDisabled();
    await field.fill('Test aus dem Klickpfad');
    await save.click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Notiz zu Anselm gespeichert' }),
    ).toBeVisible();
    await expect(field).toHaveValue('');
    await expect(notes.getByRole('listitem').first()).toContainText('Test aus dem Klickpfad');
    await expect(notes.getByRole('listitem').first()).toContainText('Demo');

    // Strg+Z nimmt die Notiz zurück
    await page.getByRole('main').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('Control+z');
    await expect(page.getByText('Rückgängig: Notiz zu Anselm entfernt')).toBeVisible();
    await expect(notes.getByText('Test aus dem Klickpfad')).toHaveCount(0);
  });

  test('Haken setzen und über den Knopf im Rahmen zurücknehmen', async ({ page }) => {
    await personRow(page, /Marlene Oswald/).click();
    const box = detail(page).getByRole('checkbox', { name: /Aufgabe \/ Projekt vereinbart/ });
    await box.click();
    await expect(box).toBeChecked();
    const frame = page.getByRole('complementary').getByRole('button', { name: /^Rückgängig/ });
    await expect(frame).toHaveAccessibleName('Rückgängig: Marlene: Aufgabe vereinbart abgehakt');
    await frame.click();
    await expect(page.getByText('Rückgängig: Marlene: wie vorher')).toBeVisible();
    await expect(box).not.toBeChecked();
  });

  test('Esc schließt das Detail', async ({ page }) => {
    await personRow(page, /Marlene Oswald/).click();
    await expect(detail(page).getByRole('heading', { name: 'Marlene Oswald' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(detail(page).getByText('Person auswählen')).toBeVisible();
  });
});
