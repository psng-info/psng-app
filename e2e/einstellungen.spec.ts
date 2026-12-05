import { expect, test } from '@playwright/test';

// Die Konfiguration blendet „Kurz erklärt“ für alle Tests aus. Hier starten wir ohne gemerkte Einstellungen.
test.use({ storageState: { cookies: [], origins: [] } });

test('Kurz erklärt: Streifen, Erklärung durchklicken, später und ausblenden', async ({
  page,
  context,
}) => {
  await page.goto('/#/talks');
  const banner = page.getByRole('region', { name: 'Neu hier' });
  await expect(banner).toBeVisible();
  await expect(banner).toContainText('Neu hier?');

  await banner.getByRole('button', { name: 'Jetzt lesen' }).click();
  const dialog = page.getByRole('dialog', { name: 'Kurz erklärt' });
  await expect(dialog).toContainText('Schritt 1 von 5');
  await expect(dialog.getByRole('heading', { name: 'Deine To-dos' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Zurück' })).toBeDisabled();
  for (const title of ['Owner', 'Abhaken und Notizen', 'Talks', 'Quellen und Einstellungen']) {
    await dialog.getByRole('button', { name: 'Weiter' }).click();
    await expect(dialog.getByRole('heading', { name: title })).toBeVisible();
  }
  await expect(dialog).toContainText('Schritt 5 von 5');
  await dialog.getByRole('button', { name: 'Zurück' }).click();
  await expect(dialog.getByRole('heading', { name: 'Talks' })).toBeVisible();

  // Esc schließt, der Streifen bleibt.
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(banner).toBeVisible();

  // „Später“ gilt nur für diese Sitzung: eine neue Seite zeigt den Streifen wieder.
  await banner.getByRole('button', { name: 'Später' }).click();
  await expect(banner).toBeHidden();
  const fresh = await context.newPage();
  await fresh.goto('/#/todos');
  await expect(fresh.getByRole('region', { name: 'Neu hier' })).toBeVisible();
  await fresh.close();

  // „Ausblenden“ bleibt auch nach dem Neuladen weg.
  await page.goto('/#/meine');
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
  await page
    .getByRole('region', { name: 'Neu hier' })
    .getByRole('button', { name: 'Ausblenden' })
    .click();
  await expect(page.getByRole('region', { name: 'Neu hier' })).toBeHidden();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Meine To-dos', level: 2 })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Neu hier' })).toBeHidden();
});

test('Erklärung bis „Fertig“ lesen blendet den Streifen aus', async ({ page }) => {
  await page.goto('/#/einstellungen');
  await page
    .getByRole('region', { name: 'Neu hier' })
    .getByRole('button', { name: 'Jetzt lesen' })
    .click();
  const dialog = page.getByRole('dialog', { name: 'Kurz erklärt' });
  for (let i = 0; i < 4; i++) await dialog.getByRole('button', { name: 'Weiter' }).click();
  await dialog.getByRole('button', { name: 'Fertig' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('region', { name: 'Neu hier' })).toBeHidden();
});

test('Einstellungen: Dunkel setzt data-theme und bleibt nach dem Neuladen', async ({ page }) => {
  await page.goto('/#/einstellungen');
  await expect(page.getByRole('heading', { name: 'Einstellungen', level: 2 })).toBeVisible();
  await page.getByRole('radio', { name: 'Dunkel' }).check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('radio', { name: 'System' }).check();
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.*/);
});

test('Einstellungen: Mood-Meter aus blendet die Stimmung aus', async ({ page }) => {
  await page.goto('/#/kandidaten');
  await expect(page.getByText(/Stimmung:/)).toBeVisible();

  await page.getByRole('link', { name: 'Einstellungen' }).first().click();
  const mood = page.getByRole('switch', { name: 'Mood-Meter' });
  await expect(mood).toBeChecked();
  await mood.click();
  await expect(mood).not.toBeChecked();

  await page.goto('/#/kandidaten');
  await expect(page.getByRole('heading', { name: 'Kandidat:innen', level: 2 })).toBeVisible();
  await expect(page.getByText(/Stimmung:/)).toHaveCount(0);
});

test('Einstellungen: „Erklärung öffnen“ öffnet die Erklärung', async ({ page }) => {
  await page.goto('/#/einstellungen');
  await page.getByRole('button', { name: 'Erklärung öffnen' }).click();
  await expect(page.getByRole('dialog', { name: 'Kurz erklärt' })).toBeVisible();
});

test('Hilfe zeigt Gruppen mit Sheets, Formularen und Doku', async ({ page }) => {
  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Weitere Seiten' })
    .getByRole('link', { name: 'Quellen und Hilfe' })
    .click();
  await expect(page).toHaveURL(/#\/hilfe$/);
  await expect(page.getByRole('heading', { name: 'Quellen und Hilfe', level: 2 })).toBeVisible();
  for (const group of ['Sheets', 'Formulare', 'Doku']) {
    await expect(page.getByRole('heading', { name: group, level: 3 })).toBeVisible();
  }
  // Der Demo-Nutzer hat u. a. die Rollen hr und bpsa.
  await expect(page.getByRole('link', { name: 'HR-Sheet (neuer Tab)' })).toBeVisible();
  const tab = page.getByRole('link', { name: 'Talk-Berichte (neuer Tab)' });
  await expect(tab).toHaveAttribute('href', /#gid=1395520428$/);
  await expect(tab).toHaveAttribute('target', '_blank');
  await expect(page.getByRole('link', { name: 'Bearbeiten (neuer Tab)' }).first()).toHaveAttribute(
    'href',
    /\/forms\/d\/.+\/edit$/,
  );

  // Gruppen lassen sich mit der Tastatur zuklappen.
  const sheets = page.locator('details', { has: page.getByRole('heading', { name: 'Sheets' }) });
  await expect(sheets).toHaveJSProperty('open', true);
  await sheets.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(sheets).toHaveJSProperty('open', false);

  await page.getByRole('button', { name: 'Erklärung öffnen' }).click();
  await expect(page.getByRole('dialog', { name: 'Kurz erklärt' })).toBeVisible();
});

test.describe('mobil', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('Mehr öffnet Quellen und Hilfe, Einstellungen und Konto', async ({ page }) => {
    await page.goto('/');
    const tabs = page.getByRole('navigation', { name: 'Hauptnavigation mobil' });
    await expect(tabs.getByRole('link')).toHaveCount(4);
    await tabs.getByRole('button', { name: 'Mehr' }).click();
    const sheet = page.getByRole('dialog', { name: 'Mehr' });
    await expect(sheet.getByRole('link', { name: 'Quellen und Hilfe' })).toBeVisible();
    await expect(sheet.getByText('Demo-Modus')).toBeVisible();
    await sheet.getByRole('link', { name: 'Einstellungen' }).click();
    await expect(page).toHaveURL(/#\/einstellungen$/);
    await expect(sheet).toBeHidden();
    await expect(tabs.getByRole('button', { name: 'Mehr' })).toHaveCSS('font-weight', '700');
  });
});
