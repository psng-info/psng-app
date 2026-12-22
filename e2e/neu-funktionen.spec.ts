import { expect, test } from '@playwright/test';

// Die Demo-Daten gehen von heute = 26.11.2026 aus.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 10, 26, 10, 0));
});

test('Feedback: aus der Seitenleiste öffnen, ausfüllen, absenden', async ({ page }) => {
  await page.goto('/#/todos');
  await page.getByRole('button', { name: 'Feedback geben' }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Feedback geben' })).toBeVisible();
  await dialog.getByLabel('Name').fill('Test Person');
  await dialog.getByRole('radio', { name: /5\s*Sehr gut/ }).check();
  await dialog.getByLabel('Idee').fill('Ein Dunkelmodus pro Tab');
  await dialog.getByRole('button', { name: 'Absenden' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByRole('status').filter({ hasText: 'Danke für dein Feedback' }),
  ).toBeVisible();
});

test('Logo: sieben schnelle Klicks zeigen die Überraschung', async ({ page }) => {
  await page.goto('/#/todos');
  const logo = page.getByRole('link', { name: /Willkommensseite/ }).first();
  for (let i = 0; i < 7; i++) await logo.click();
  await expect(page.getByRole('status').filter({ hasText: 'Gut gefunden' })).toBeVisible();
});

test('Meine leer abhaken: Feier mit Konfetti', async ({ page }) => {
  // Die BPSA-Zeilen des Demo-Nutzers (nur lesen, nicht abhakbar) halten „Meine“ sonst dauerhaft über 0.
  // Darum liefert die BPSA-Fixture hier nur die Kopfzeile.
  await page.route('**/tests/fixtures/bpsa.json*', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: 'export default { bpsa: [["ID","To-do","Status","Ebene","Modus","Ziel","Bereich","Prio","Deadline","Wartet auf","Delegiert an","Nächster Schritt","Quelle","Link","Erfasst","Erledigt","Notiz","Geändert","Owner","Kontext","Verknüpft"]] };',
    }),
  );
  await page.goto('/#/todos');
  const boxes = page.getByRole('checkbox', { name: /^Als erledigt markieren:/ });
  await expect(boxes.first()).toBeVisible();
  // Jedes Abhaken entfernt eine Zeile aus der Liste (Standard: nur offene).
  for (let n = await boxes.count(); n > 0; n = await boxes.count()) {
    await boxes.first().click();
    await expect(boxes).toHaveCount(n - 1);
  }
  await expect(page.locator('.confetti')).toHaveCount(1);
  const lines = [
    'Alles erledigt. Das Protokoll ist sauber.',
    'Null offene Punkte. Peer Review bestanden.',
    'Hypothese bestätigt: Du bist durch.',
    'Liste leer. Zeit für Tee.',
    'Keine offenen Messwerte mehr. Das Labor ist aufgeräumt.',
    'Versuchsreihe abgeschlossen. Ergebnis: Feierabend.',
  ];
  await expect(
    page.getByText(new RegExp(lines.map((l) => l.replace(/\./g, '\\.')).join('|'))).first(),
  ).toBeVisible();
});

test('Alle: Suche mit zwei Wörtern findet ein erledigtes To-do', async ({ page }) => {
  await page.goto('/#/todos/alle');
  await page.getByRole('searchbox', { name: 'Suche' }).fill('Probeaufgabe Rieder');
  // Erledigte sind standardmäßig ausgeblendet.
  await expect(page.locator('[data-todo-id="T19"]')).toHaveCount(0);
  await page.getByRole('button', { name: /^Filter/ }).click();
  await page.getByLabel('Erledigte zeigen').check();
  await expect(page.locator('[data-todo-id="T19"]')).toBeVisible();
  await expect(page.locator('[data-todo-id]')).toHaveCount(1);
});

test('Fotos: Teamfoto in der Liste, kein Speaker-Foto bei erfundenen Speakern', async ({
  page,
}) => {
  await page.goto('/#/todos/alle');
  await expect(page.locator('img[src^="/people/team/"]').first()).toBeAttached();
  await page.goto('/#/talks');
  await expect(page.getByText('Emil Varnholt').first()).toBeVisible();
  // Demo-Speaker sind erfunden, also kein Foto aus /people/speaker/; die Avatare zeigen Initialen.
  await expect(page.locator('img[src^="/people/speaker/"]')).toHaveCount(0);
});
