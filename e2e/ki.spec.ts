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

test('KI-Chat: freie Eingabe, Antwort-Entwurf, Footer-Position, Nachbessern', async ({ page }) => {
  await page.goto('/#/einstellungen');
  await page.getByRole('switch', { name: 'KI-Funktionen' }).click();
  await expect(page.getByRole('switch', { name: 'KI-Funktionen' })).toBeChecked();

  await page.goto('/#/todos/alle');
  await page.getByRole('button', { name: 'KI-Chat' }).click();
  await page.getByLabel('Nachricht oder Notizen').fill('Flyer für Dezember drucken');
  await page.getByRole('checkbox', { name: 'Auch Antwort-Entwurf erstellen' }).click();
  await page.getByRole('button', { name: 'Mit Claude verarbeiten' }).click();

  const review = page.getByRole('dialog', { name: 'Vorschlag von Claude' });
  await expect(review.getByText('Antwort-Entwurf')).toBeVisible();
  await expect(review.getByRole('button', { name: 'Kopieren' })).toBeVisible();
  await expect(review.getByText('Flyer für Dezember drucken', { exact: true })).toBeVisible();
  // Ein neues To-do hat immer einen Bereich, sonst fehlt es im Bereichsfilter.
  await expect(review.getByText('Bereich', { exact: true })).toBeVisible();

  const footer = review.getByRole('button', { name: /^Übernehmen/ }).locator('..');
  const sheetBox = await review.boundingBox();
  const footerBox = await footer.boundingBox();
  expect(sheetBox).not.toBeNull();
  expect(footerBox).not.toBeNull();
  expect(
    Math.abs(footerBox!.y + footerBox!.height - (sheetBox!.y + sheetBox!.height)),
  ).toBeLessThanOrEqual(2);

  await review.getByLabel('Nachbessern').fill('Prio A');
  await review.getByRole('button', { name: 'Nachbessern' }).click();
  await expect(review.getByText('Prio', { exact: true })).toBeVisible();
  await expect(review.getByText('Neu: A')).toBeVisible();
});

test('Fenster schließen bricht nichts ab: Claude arbeitet weiter, der Vorschlag bleibt', async ({
  page,
}) => {
  // Hält den Demo-Vorschlag an, bis der Test ihn freigibt.
  let release = (): void => {};
  const gate = new Promise<void>((resolve) => (release = resolve));
  let requests = 0;
  await page.route('**/domain/ai/mock.ts*', async (route) => {
    requests += 1;
    await gate;
    await route.continue();
  });

  await page.goto('/#/einstellungen');
  await page.getByRole('switch', { name: 'KI-Funktionen' }).click();
  await page.goto('/#/todos/alle');
  await page.getByRole('button', { name: 'KI-Chat' }).click();
  await page.getByLabel('Nachricht oder Notizen').fill('Flyer für Dezember drucken');
  await page.getByRole('button', { name: 'Mit Claude verarbeiten' }).click();

  const review = page.getByRole('dialog', { name: 'Vorschlag von Claude' });
  const bar = page.getByRole('region', { name: 'Vorgemerkt für Claude' });
  await expect(review.getByText(/Claude arbeitet weiter/)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(review).toHaveCount(0);
  await expect(bar.getByText('Claude arbeitet noch')).toBeVisible();
  await expect(bar.getByRole('button', { name: 'Ansehen', exact: true })).toHaveCount(0);

  // Währenddessen weiterarbeiten: eine Notiz vormerken und die Seite wechseln.
  const detail = page.getByRole('complementary', { name: 'Detail' });
  await page.locator('[data-todo-id="T116"] [data-todo-open]').click();
  await expect(detail.getByText('T116', { exact: true })).toBeVisible();
  await detail.getByLabel('Neue Notiz').fill('kam später dazu');
  await detail.getByRole('button', { name: 'Für Claude vormerken' }).click();
  await page.goto('/#/talks');
  await expect(bar.getByText('Claude arbeitet noch')).toBeVisible();

  release();
  await expect(bar.getByText('Vorschlag fertig')).toBeVisible();
  await bar.getByRole('button', { name: 'Ansehen', exact: true }).click();
  await expect(review.getByText('Flyer für Dezember drucken', { exact: true })).toBeVisible();

  // Der Vorschlag kennt die spätere Notiz nicht und sagt das.
  await expect(review.getByText(/Notizen seitdem geändert/)).toBeVisible();

  // Noch einmal schließen und öffnen: derselbe Vorschlag, keine zweite Anfrage.
  await page.keyboard.press('Escape');
  await expect(review).toHaveCount(0);
  await bar.getByRole('button', { name: 'Ansehen', exact: true }).click();
  await review.getByRole('button', { name: 'Übernehmen (1)' }).click();
  await expect(review).toHaveCount(0);
  expect(requests).toBe(1);

  // Die später vorgemerkte Notiz ist noch da.
  await expect(bar.getByText('1 To-do', { exact: true })).toBeVisible();
  await expect(bar.getByRole('button', { name: 'Mit Claude verarbeiten' })).toBeVisible();
});

for (const width of [1280, 375]) {
  test(`Vorgemerktes bearbeiten, Vorschlag schließen und wieder ansehen (${width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 812 });
    await page.addInitScript(() => localStorage.setItem('psng-ai', 'on'));
    await page.goto('/#/todos/alle');

    await page.locator('[data-todo-id="T116"] [data-todo-open]').click();
    const detail =
      width === 1280
        ? page.getByRole('complementary', { name: 'Detail' })
        : page.getByRole('dialog');
    await detail.getByLabel('Neue Notiz').fill('erster Entwurf');
    await detail.getByRole('button', { name: 'Für Claude vormerken' }).click();

    // Direkt im Detail bearbeiten: der Text wird ersetzt, nicht angehängt.
    await detail.getByRole('button', { name: 'Bearbeiten', exact: true }).click();
    await detail.getByLabel('Vorgemerkter Text: Vorgemerkt für Claude').fill('zweiter Entwurf');
    await detail.getByRole('button', { name: 'Speichern', exact: true }).click();
    await expect(detail.getByText('zweiter Entwurf')).toBeVisible();
    await expect(detail.getByText('erster Entwurf')).toHaveCount(0);
    if (width === 375) await page.keyboard.press('Escape');

    // Die Leiste öffnet die Liste. Dort steht der Titel statt der ID.
    const bar = page.getByRole('region', { name: 'Vorgemerkt für Claude' });
    await bar.getByRole('button', { name: /^Vorgemerkt/ }).click();
    const list = page.getByRole('dialog', { name: 'Vorgemerkt für Claude' });
    await expect(list.getByText('Heute fälliges Beispiel-To-do')).toBeVisible();
    await list.getByRole('button', { name: 'Bearbeiten' }).click();
    await list.getByRole('textbox').fill('ist erledigt');
    await list.getByRole('button', { name: 'Speichern' }).click();
    await expect(list.getByText('ist erledigt')).toBeVisible();
    await list.getByRole('button', { name: 'Mit Claude verarbeiten' }).click();

    // Vorschlag schließen, Notiz ändern, wieder ansehen: Hinweis und neue Anfrage auf Wunsch.
    const review = page.getByRole('dialog', { name: 'Vorschlag von Claude' });
    await expect(review.getByText('ist erledigt')).toBeVisible();
    await page.keyboard.press('Escape');
    await bar.getByRole('button', { name: /^Vorschlag fertig/ }).click();
    await list.getByRole('button', { name: 'Bearbeiten' }).click();
    await list.getByRole('textbox').fill('doch noch offen');
    await list.getByRole('button', { name: 'Speichern' }).click();
    await page.keyboard.press('Escape');
    await bar.getByRole('button', { name: 'Ansehen', exact: true }).click();
    await expect(review.getByText('ist erledigt')).toBeVisible();
    await expect(review.getByText(/Notizen seitdem geändert/)).toBeVisible();
    await review.getByRole('button', { name: 'Neu verarbeiten' }).click();
    await expect(review.getByText('doch noch offen')).toBeVisible();
    await expect(review.getByText(/Notizen seitdem geändert/)).toHaveCount(0);

    // Entfernen: Danach ist die Leiste weg.
    await review.getByRole('button', { name: 'Vorgemerkte Notizen verwerfen' }).click();
    await expect(bar).toHaveCount(0);
  });
}
