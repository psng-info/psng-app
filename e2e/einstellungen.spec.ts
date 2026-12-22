import { expect, test } from '@playwright/test';

// Die Konfiguration blendet „Kurz erklärt“ für alle Tests aus. Hier starten wir ohne gemerkte Einstellungen.
test.use({ storageState: { cookies: [], origins: [] } });

test('Tour: Streifen, Weiter navigiert und hebt hervor, Esc schließt, später und ausblenden', async ({
  page,
  context,
}) => {
  await page.goto('/#/talks');
  const banner = page.getByRole('region', { name: 'Neu hier' });
  await expect(banner).toBeVisible();
  await expect(banner).toContainText('Neu hier?');

  await banner.getByRole('button', { name: 'Tour starten' }).click();
  const dialog = page.getByRole('dialog', { name: 'Kurz erklärt' });
  await expect(dialog).toContainText('Einstieg · 1 von 1');
  await expect(dialog.getByRole('heading', { name: 'Willkommen' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Zurück' })).toBeDisabled();
  // Schritt 1 wechselt im Hintergrund zu den To-dos, ohne Spotlight.
  await expect(page).toHaveURL(/#\/todos$/);
  await expect(page.getByTestId('tour-spotlight')).toHaveCount(0);

  // Weiter: Nav-Eintrag „To-dos“ ist hervorgehoben.
  await dialog.getByRole('button', { name: 'Weiter' }).click();
  await expect(dialog.getByRole('heading', { name: 'Meine To-dos' })).toBeVisible();
  const spot = page.getByTestId('tour-spotlight');
  await expect(spot).toBeVisible();
  const nav = page
    .getByRole('navigation', { name: 'Hauptnavigation' })
    .getByRole('link', { name: 'To-dos' });
  await expect
    .poll(async () => {
      const [s, n] = [await spot.boundingBox(), await nav.boundingBox()];
      return !!s && !!n && s.x <= n.x && s.y <= n.y && s.x + s.width >= n.x + n.width;
    })
    .toBe(true);

  // Weiter bis „Talks“: Ansicht wechselt, ohne Link in den Schritten.
  await expect(dialog.getByRole('link')).toHaveCount(0);
  for (let i = 0; i < 7; i++) await dialog.getByRole('button', { name: 'Weiter' }).click();
  await expect(dialog.getByRole('heading', { name: 'Nächster Talk' })).toBeVisible();
  await expect(page).toHaveURL(/#\/talks$/);
  await dialog.getByRole('button', { name: 'Zurück' }).click();
  await expect(dialog.getByRole('heading', { name: 'Neues To-do und Tastenkürzel' })).toBeVisible();

  // Pfeiltaste führt weiter, Esc schließt und kehrt zur Startansicht zurück. Der Streifen bleibt.
  await page.keyboard.press('ArrowRight');
  await expect(dialog.getByRole('heading', { name: 'Nächster Talk' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/#\/talks$/);
  await expect(banner).toBeVisible();

  // „Später“ gilt nur für diese Sitzung: eine neue Seite zeigt den Streifen wieder.
  await banner.getByRole('button', { name: 'Später' }).click();
  await expect(banner).toBeHidden();
  const fresh = await context.newPage();
  await fresh.goto('/#/todos');
  await expect(fresh.getByRole('region', { name: 'Neu hier' })).toBeVisible();
  await fresh.close();

  // „Ausblenden“ bleibt auch nach dem Neuladen weg.
  await page.goto('/#/todos');
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
  await page
    .getByRole('region', { name: 'Neu hier' })
    .getByRole('button', { name: 'Ausblenden' })
    .click();
  await expect(page.getByRole('region', { name: 'Neu hier' })).toBeHidden();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'To-dos', level: 1 })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Neu hier' })).toBeHidden();
});

test('Tour bis „Fertig“ blendet den Streifen aus', async ({ page }) => {
  await page.goto('/#/einstellungen');
  await page
    .getByRole('region', { name: 'Neu hier' })
    .getByRole('button', { name: 'Tour starten' })
    .click();
  const dialog = page.getByRole('dialog', { name: 'Kurz erklärt' });
  await expect(dialog).toContainText('Einstieg · 1 von 1');
  // Der Demo-Nutzer hat die Rolle hr, am Desktop gibt es also alle Blöcke bis „Abschluss“.
  const weiter = dialog.getByRole('button', { name: 'Weiter' });
  for (let i = 0; i < 40 && (await weiter.isVisible()); i++) await weiter.click();
  await expect(dialog).toContainText('Abschluss · 3 von 3');
  await expect(dialog.getByRole('heading', { name: 'Feedback geben' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Fertig' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('region', { name: 'Neu hier' })).toBeHidden();
});

test('Einstellungen: Dunkel setzt data-theme und bleibt nach dem Neuladen', async ({ page }) => {
  await page.goto('/#/einstellungen');
  await expect(page.getByRole('heading', { name: 'Einstellungen', level: 1 })).toBeVisible();
  await page.getByRole('radio', { name: 'Dunkel' }).check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('radio', { name: 'System' }).check();
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.*/);
});

test('Einstellungen: Theme wählen setzt data-palette und bleibt nach dem Neuladen', async ({
  page,
}) => {
  await page.goto('/#/einstellungen');
  await expect(page.locator('html')).toHaveAttribute('data-palette', 'psng');
  const group = page.getByRole('group', { name: 'Theme' });
  for (const [label, value] of [
    ['Psychedelic', 'psychedelic'],
    ['Medieval', 'medieval'],
    ['Arcane', 'arcane'],
    ['Kosmos', 'kosmos'],
    ['Love', 'love'],
    ['Net of PSNG', 'netz'],
  ] as const) {
    await group.getByRole('radio', { name: label }).check();
    await expect(page.locator('html')).toHaveAttribute('data-palette', value);
  }
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-palette', 'netz');
  await expect(group.getByRole('radio', { name: 'Net of PSNG' })).toBeChecked();
  // Die Browserleiste folgt dem Hintergrund der Palette.
  const meta = await page.locator('meta[name="theme-color"]').getAttribute('content');
  const bg = await page.evaluate<string>(
    `getComputedStyle(document.documentElement).backgroundColor`,
  );
  expect(meta).toBe(bg);
  await group.getByRole('radio', { name: 'PSNG (Standard)' }).check();
  await expect(page.locator('html')).toHaveAttribute('data-palette', 'psng');
});

test('Effekt-Ebenen: aus beim Standard, an in einem Theme, still bei reduzierter Bewegung', async ({
  page,
}) => {
  const style = (sel: string, prop: string) =>
    page.evaluate<string>(
      `getComputedStyle(document.querySelector(${JSON.stringify(sel)})).${prop}`,
    );
  await page.goto('/#/todos');
  await expect(page.locator('html')).toHaveAttribute('data-palette', 'psng');
  await expect(page.locator('.fx')).toBeHidden();

  await page.evaluate(`localStorage.setItem('psng-palette', 'kosmos')`);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-palette', 'kosmos');
  expect(await style('.fx', 'display')).toBe('block');
  expect(await style('.fx-a', 'animationName')).not.toBe('none');
  // Die Ebenen fangen keine Klicks ab.
  expect(await style('.fx', 'pointerEvents')).toBe('none');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await style('.fx-a', 'animationName')).toBe('none');
  await page.evaluate(`localStorage.removeItem('psng-palette')`);
});

test('Einstellungen: Net of PSNG Video-Auswahl wechselt Quelle, bleibt erhalten und respektiert reduzierte Bewegung', async ({
  page,
}) => {
  await page.goto('/#/einstellungen');
  const themeGroup = page.getByRole('group', { name: 'Theme' });
  await themeGroup.getByRole('radio', { name: 'Net of PSNG' }).check();

  await expect(page.getByText('PSNG Netz Animation')).toHaveCount(0);

  const video = page.locator('video.fx-video');
  await expect(video).toHaveAttribute('src', /\/videos\/psng-net-forward\.mp4$/);
  await expect(video).toHaveJSProperty('playbackRate', 1);

  const box = await video.boundingBox();
  expect(box).not.toBeNull();
  expect(Math.round(box!.x)).toBe(232);
  expect(Math.round(box!.width)).toBe(1280 - 232);

  const videoGroup = themeGroup.getByRole('group', { name: 'Net of PSNG Animation' });
  const btnA = videoGroup.getByRole('button', { name: 'Animation A: Vorwärts' });
  const btnB = videoGroup.getByRole('button', { name: 'Animation B: Abwärts' });
  await expect(btnA).toHaveAttribute('aria-pressed', 'true');
  await expect(btnB).toHaveAttribute('aria-pressed', 'false');

  await btnB.click();
  await expect(video).toHaveAttribute('src', /\/videos\/psng-net-downward\.mp4$/);
  await expect(video).toHaveJSProperty('playbackRate', 1);
  await expect(btnB).toHaveAttribute('aria-pressed', 'true');

  await page.reload();
  await expect(page.locator('video.fx-video')).toHaveAttribute(
    'src',
    /\/videos\/psng-net-downward\.mp4$/,
  );
  await expect(page.locator('video.fx-video')).toHaveJSProperty('playbackRate', 1);
  await expect(
    page
      .getByRole('group', { name: 'Theme' })
      .getByRole('group', { name: 'Net of PSNG Animation' })
      .getByRole('button', { name: 'Animation B: Abwärts' }),
  ).toHaveAttribute('aria-pressed', 'true');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('video.fx-video')).toHaveCount(0);

  await page.evaluate(() => {
    localStorage.removeItem('psng-palette');
    localStorage.removeItem('psng-video');
  });
});

test('Einstellungen: Die Stimmung erscheint erst, wenn das Mood-Meter an ist', async ({ page }) => {
  await page.goto('/#/kandidaten');
  await expect(page.getByRole('heading', { name: 'Kandidat:innen', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: /^Handlungsbedarf/ })).toBeVisible();
  await expect(page.getByText(/Stimmung:/)).toHaveCount(0);

  await page.getByRole('link', { name: 'Einstellungen' }).first().click();
  const mood = page.getByRole('switch', { name: 'Mood-Meter' });
  await expect(mood).not.toBeChecked();
  await mood.click();
  await expect(mood).toBeChecked();

  await page.goto('/#/kandidaten');
  await expect(page.getByText(/Stimmung:/)).toBeVisible();
});

test('Einstellungen: „Tour starten“ startet die Tour', async ({ page }) => {
  await page.goto('/#/einstellungen');
  // Auch der Hinweisstreifen hat einen Knopf „Tour starten“, hier zählt der in den Einstellungen.
  await page.getByRole('button', { name: 'Tour starten' }).last().click();
  await expect(page.getByRole('dialog', { name: 'Kurz erklärt' })).toBeVisible();
});

test('Hilfe zeigt Gruppen mit Sheets, Formularen und Doku', async ({ page }) => {
  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Weitere Seiten' })
    .getByRole('link', { name: 'Quellen und Hilfe' })
    .click();
  await expect(page).toHaveURL(/#\/hilfe$/);
  await expect(page.getByRole('heading', { name: 'Quellen und Hilfe', level: 1 })).toBeVisible();
  // Zwei Hauptbereiche, standardmäßig eingeklappt. Quellen aufklappen.
  await expect(page.getByRole('heading', { name: 'Erklärung', level: 2 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Sheets', level: 3 })).toBeHidden();
  await page.getByRole('heading', { name: 'Quellen', level: 2 }).click();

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
  const sheets = page
    .locator('details', { has: page.getByRole('heading', { name: 'Sheets', level: 3 }) })
    .last();
  await expect(sheets).toHaveJSProperty('open', true);
  await sheets.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(sheets).toHaveJSProperty('open', false);

  await page.getByRole('heading', { name: 'Erklärung', level: 2 }).click();
  await page.getByRole('button', { name: 'Tour starten' }).last().click();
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

test('Tour: Blöcke mit Fortschritt, Talk-Detail wird geöffnet und wieder geschlossen, Block überspringen', async ({
  page,
}) => {
  await page.goto('/#/todos');
  await page
    .getByRole('region', { name: 'Neu hier' })
    .getByRole('button', { name: 'Tour starten' })
    .click();
  const dialog = page.getByRole('dialog', { name: 'Kurz erklärt' });
  const weiter = dialog.getByRole('button', { name: 'Weiter' });
  const skip = dialog.getByRole('button', { name: 'Block überspringen' });

  // „Willkommen“ ist ein eigener Block ohne Überspringen, der To-dos-Block bietet es am Anfang an.
  await expect(skip).toHaveCount(0);
  await weiter.click();
  await expect(dialog).toContainText('To-dos · 1 von 7');
  await expect(skip).toBeVisible();
  await weiter.click();
  await expect(dialog).toContainText('To-dos · 2 von 7');
  await expect(skip).toHaveCount(0);

  // Block überspringen führt zum ersten Schritt von „Talks“.
  await dialog.getByRole('button', { name: 'Zurück' }).click();
  await skip.click();
  await expect(dialog).toContainText('Talks · 1 von 8');
  await expect(dialog.getByRole('heading', { name: 'Nächster Talk' })).toBeVisible();
  await expect(page).toHaveURL(/#\/talks$/);
  await expect(page.getByTestId('tour-spotlight')).toBeVisible();

  // Bis „Ablauf in Strichen“: die Tour öffnet den ersten Talk.
  for (let i = 0; i < 4; i++) await weiter.click();
  await expect(dialog.getByRole('heading', { name: 'Ablauf in Strichen' })).toBeVisible();
  await expect(page).toHaveURL(/#\/talks\/.+/);
  await expect(page.getByTestId('tour-spotlight')).toBeVisible();
  await weiter.click();
  await expect(dialog.getByRole('heading', { name: 'Owner eines Schritts setzen' })).toBeVisible();
  await expect(page).toHaveURL(/#\/talks\/.+/);
  await weiter.click();
  await expect(dialog.getByRole('heading', { name: 'Talk-Bericht' })).toBeVisible();

  // Danach wird das Detail wieder geschlossen.
  await weiter.click();
  await expect(dialog.getByRole('heading', { name: 'Zahlen' })).toBeVisible();
  await expect(page).toHaveURL(/#\/talks$/);

  // Weiter in den Block „Kandidat:innen“, dort lässt sich ebenfalls überspringen.
  await weiter.click();
  await expect(dialog).toContainText('Kandidat:innen · 1 von 5');
  await skip.click();
  await expect(dialog).toContainText('Abschluss · 1 von 3');
  await expect(dialog.getByRole('heading', { name: 'Quellen und Hilfe' })).toBeVisible();
});
