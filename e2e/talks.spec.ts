import { expect, test, type Page } from '@playwright/test';

const KEY = encodeURIComponent('03.12.2026 · Selina Marquardt');

// Die Demo-Daten gehen von heute = 26.11.2026 aus.
async function fixToday(page: Page): Promise<void> {
  await page.clock.setFixedTime(new Date(2026, 10, 26, 10, 0));
}

test('Talks: Zahlenzeile filtern, Zeile öffnen, Ablauf sehen', async ({ page }) => {
  await page.goto('/#/talks');
  await expect(page.getByRole('region', { name: 'Nächster Talk' })).toBeVisible();

  const held = page.getByRole('group', { name: 'Talks filtern' }).getByRole('button', {
    name: /^\d+\s*gehalten/,
  });
  await held.click();
  await expect(held).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('heading', { name: 'Anstehend' })).toHaveCount(0);

  await held.click();
  const list = page.getByRole('region', { name: 'Talkliste' });
  await list.getByRole('button', { name: /Breathing and Body/ }).click();
  await expect(page).toHaveURL(/#\/talks\/.+/);
  const detail = page.getByRole('complementary', { name: 'Detail' });
  await expect(detail.getByRole('heading', { name: /^Ablauf/ })).toBeVisible();
  await expect(detail.getByRole('button', { name: /Kontakt anzeigen/ })).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/#\/talks$/);
  await expect(detail.getByText('Talk auswählen')).toBeVisible();
});

test('Talks: Klick auf den offenen Talk hebt die Detailkarte hervor, Segmente in jeder Zeile', async ({
  page,
}) => {
  await page.goto('/#/talks');
  const list = page.getByRole('region', { name: 'Talkliste' });
  // Fortschritt als einzelne Segmente, auch bei vergangenen Talks.
  await expect(list.getByRole('img', { name: /Schritten erledigt/ }).first()).toBeVisible();
  const row = list.getByRole('button', { name: /Breathing and Body/ });
  await row.click();
  const detail = page.getByRole('complementary', { name: 'Detail' });
  await expect(detail.getByRole('img', { name: /Schritten erledigt/ }).first()).toBeVisible();
  await row.click();
  await expect(detail).toHaveClass(/detail-flash/);
  await expect(page).toHaveURL(/#\/talks\/.+/);
});

test('Talks: kein horizontaler Überlauf bei 375px, auch mit offenem Detail', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/#/talks');
  await expect(page.getByRole('region', { name: 'Nächster Talk' })).toBeVisible();
  await page
    .getByRole('region', { name: 'Talkliste' })
    .getByRole('button', { name: /Breathing and Body/ })
    .click();
  await expect(page.getByRole('dialog')).toBeVisible();
  const overflow = await page.evaluate<number>(
    'document.documentElement.scrollWidth - window.innerWidth',
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test('Talks: Schritt-Owner ändern, Schritt abhaken, Eckdaten ändern (Demo)', async ({ page }) => {
  await fixToday(page);
  await page.goto(`/#/talks/${KEY}`);
  const card = page.getByRole('complementary', { name: 'Detail' });
  await expect(card.getByRole('heading', { name: /^Ablauf/ })).toBeVisible();

  // Owner und Notiz im Bottom-Sheet ändern
  await card.getByRole('button', { name: /^Raum bzw\. Zoom organisiert bearbeiten/ }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByRole('button', { name: 'Speichern' })).toBeDisabled();
  await sheet.getByLabel('Owner').selectOption('Lokale Orga');
  await sheet.getByLabel('Notiz').fill('Raum 3 reserviert');
  await sheet.getByRole('button', { name: 'Speichern' }).click();
  await expect(sheet).toBeHidden();
  await expect(
    card.getByRole('button', { name: 'Raum bzw. Zoom organisiert bearbeiten, Owner: Lokale Orga' }),
  ).toBeVisible();
  await expect(card.getByText('Raum 3 reserviert')).toBeVisible();
  await expect(
    page.getByRole('status').filter({ hasText: 'Raum/Zoom Owner Lokale Orga' }),
  ).toBeVisible();

  // Schritt direkt abhaken: der Fortschritt steigt
  const progress = card.getByRole('heading', { name: /^Ablauf/ });
  const before = Number(/(\d+) von/.exec((await progress.textContent()) ?? '')?.[1]);
  const box = card.getByRole('checkbox', { name: /^Als erledigt markieren:/ }).first();
  const label = (await box.getAttribute('aria-label')) ?? '';
  await box.click();
  await expect(card.getByRole('heading', { name: /^Ablauf/ })).toContainText(`${before + 1} von`);
  await expect(card.getByRole('checkbox', { name: label })).toHaveCount(0);

  // Eckdaten: Ort ändern
  await card.getByRole('button', { name: 'Eckdaten bearbeiten' }).click();
  await sheet.getByLabel('Ort', { exact: true }).fill('Seminarraum 12');
  await sheet.getByRole('button', { name: 'Speichern' }).click();
  await expect(card.getByText('Seminarraum 12')).toBeVisible();
});

test('Talks: „Weitere Schritte“ und „Erledigt“ klappen auf, Abgehaktes rückt nach', async ({
  page,
}) => {
  await fixToday(page);
  await page.goto(`/#/talks/${KEY}`);
  const card = page.getByRole('complementary', { name: 'Detail' });
  const next = card.getByRole('region', { name: 'Als Nächstes' });
  await expect(next.getByRole('checkbox')).toHaveCount(3);
  const label = (await next.getByRole('checkbox').first().getAttribute('aria-label')) ?? '';
  const step = label.replace('Als erledigt markieren: ', '');
  await next.getByRole('checkbox').first().click();
  await expect(next.getByRole('checkbox', { name: label })).toHaveCount(0);
  await expect(next.getByRole('checkbox')).toHaveCount(3);
  await card
    .getByText(/^Erledigt/)
    .first()
    .click();
  await expect(card.getByRole('button', { name: new RegExp(`^${step} bearbeiten`) })).toBeVisible();

  // Auch spätere Schritte lassen sich abhaken.
  await card.getByText(/^Weitere Schritte/).click();
  await card.getByRole('checkbox', { name: /Talk-Bericht/ }).scrollIntoViewIfNeeded();
  await expect(card.getByRole('checkbox', { name: /Talk-Bericht/ })).toBeEnabled();
});

test('Talks: „Details“ beim nächsten Talk lässt die Seite stehen', async ({ page }) => {
  await fixToday(page);
  await page.goto('/#/talks');
  await page
    .getByRole('region', { name: 'Nächster Talk' })
    .getByRole('button', { name: 'Details' })
    .click();
  const next = page
    .getByRole('complementary', { name: 'Detail' })
    .getByRole('region', { name: 'Als Nächstes' });
  await expect(next.getByRole('checkbox').first()).toBeInViewport();
  await page.waitForTimeout(500);
  expect(await page.evaluate<number>('window.scrollY')).toBe(0);
});

test('Talks: Klick unten bei den Zahlen holt das Detail ins Bild', async ({ page }) => {
  await fixToday(page);
  await page.goto('/#/talks');
  const row = page.locator('[data-tour="talks-numbers"]').getByRole('link').first();
  await row.click();
  await expect(
    page.getByRole('complementary', { name: 'Detail' }).getByRole('heading', { level: 3 }),
  ).toBeInViewport();
});

test('Talks: Verknüpfte To-dos führen zum To-do', async ({ page }) => {
  await fixToday(page);
  await page.goto(`/#/talks/${KEY}`);
  const card = page.getByRole('complementary', { name: 'Detail' });
  await expect(card.getByRole('heading', { name: /^Verknüpfte To-dos \(1\)/ })).toBeVisible();
  await card.getByRole('link', { name: /T61/ }).click();
  await expect(page).toHaveURL(/#\/todos\/T61$/);
  await expect(
    page.getByRole('complementary', { name: 'Detail' }).getByRole('heading', { level: 3 }),
  ).toContainText('Dezember-Lecture Marquardt');
});

test('Talks: Bericht direkt ausfüllen und speichern (Demo)', async ({ page }) => {
  await fixToday(page);
  await page.goto(`/#/talks/${KEY}`);
  const card = page.getByRole('complementary', { name: 'Detail' });
  await expect(card.getByRole('heading', { name: /^Ablauf/ })).toBeVisible();
  await expect(card.getByText(/Bericht vorhanden/)).toHaveCount(0);

  await card.getByText('Bericht ausfüllen', { exact: true }).click();
  const form = card.getByRole('form', { name: 'Talk-Bericht' });
  await form.getByLabel('Teilnehmende vor Ort').fill('abc');
  await form.getByRole('button', { name: 'Speichern' }).click();
  await expect(form.getByText('Bitte eine ganze Zahl ab 0 eintragen.')).toBeVisible();

  await form.getByLabel('Teilnehmende vor Ort').fill('12');
  await form.getByLabel('Teilnehmende online (Maximum)').fill('30');
  await form.getByLabel('Was lief gut?').fill('Gute Fragen aus dem Publikum.');
  await form.getByLabel('Aufnahme vorhanden?').selectOption('Ja');
  await form.getByRole('button', { name: 'Speichern' }).click();

  await expect(form.getByText('Bericht gespeichert.')).toBeVisible();
  await expect(card.getByText(/Bericht vorhanden: von Demo am \d{2}\.\d{2}\.\d{4}/)).toBeVisible();
});

test('Talks: Schritt ändern und über den Knopf im Rahmen zurücknehmen (Demo)', async ({ page }) => {
  await fixToday(page);
  await page.goto(`/#/talks/${KEY}`);
  const card = page.getByRole('complementary', { name: 'Detail' });
  await expect(card.getByRole('heading', { name: /^Ablauf/ })).toBeVisible();
  const step = /^Raum bzw\. Zoom organisiert bearbeiten/;
  const before = (await card.getByRole('button', { name: step }).getAttribute('aria-label')) ?? '';

  await card.getByRole('button', { name: step }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('Owner').selectOption('Lokale Orga');
  await sheet.getByRole('button', { name: 'Speichern' }).click();
  await expect(sheet).toBeHidden();
  await expect(
    card.getByRole('button', { name: 'Raum bzw. Zoom organisiert bearbeiten, Owner: Lokale Orga' }),
  ).toBeVisible();

  const frame = page.getByRole('complementary').getByRole('button', { name: /^Rückgängig/ });
  await expect(frame).toHaveAccessibleName(/^Rückgängig: .*Raum\/Zoom Owner Lokale Orga$/);
  await frame.click();
  await expect(page.getByText(/^Rückgängig: .*Raum\/Zoom wie vorher$/)).toBeVisible();
  await expect(card.getByRole('button', { name: before })).toBeVisible();
});
