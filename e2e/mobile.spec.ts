import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });

const KEY = encodeURIComponent('03.12.2026 · Selina Marquardt');

const scrollY = (page: Page): Promise<number> => page.evaluate<number>('window.scrollY');
const scrollTo = (page: Page, y: number | 'end'): Promise<unknown> =>
  page.evaluate(`window.scrollTo(0, ${y === 'end' ? 'document.body.scrollHeight' : y})`);

async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const over = await page.evaluate<number>(
    'document.documentElement.scrollWidth - document.documentElement.clientWidth',
  );
  expect(over).toBeLessThanOrEqual(0);
}

test('Handy: kein horizontales Überlaufen auf jeder Route', async ({ page }) => {
  const routes = [
    '#/todos',
    '#/todos/alle',
    '#/todos/alle/T01',
    '#/talks',
    `#/talks/${KEY}`,
    '#/kandidaten',
    '#/bpsa',
    '#/timeline',
    '#/einstellungen',
    '#/hilfe',
  ];
  for (const route of routes) {
    await page.goto(`/${route}`);
    // Per ID statt Rolle: bei offenem Detail (Dialog) ist main für Screenreader ausgeblendet.
    await expect(page.locator('#inhalt')).toBeVisible();
    await page.waitForLoadState('networkidle');
    await expectNoHorizontalOverflow(page);
  }
});

test('Handy: Tab-Wechsel beginnt oben, Mehr navigiert und schließt', async ({ page }) => {
  await page.goto('/#/todos/alle');
  const tabs = page.getByRole('navigation', { name: 'Hauptnavigation mobil' });
  await expect(tabs).toBeVisible();

  for (const name of ['Talks', 'Kandidat:innen', 'BPSA', 'To-dos']) {
    await page.waitForLoadState('networkidle');
    await scrollTo(page, 'end');
    await tabs.getByRole('link', { name }).click();
    await expect.poll(() => scrollY(page)).toBe(0);
    await expectNoHorizontalOverflow(page);
  }

  for (const [label, hash] of [
    ['Einstellungen', '#/einstellungen'],
    ['Quellen und Hilfe', '#/hilfe'],
  ] as const) {
    await scrollTo(page, 'end');
    await tabs.getByRole('button', { name: 'Mehr' }).click();
    const sheet = page.getByRole('dialog');
    await sheet.getByRole('link', { name: label }).click();
    await expect(page).toHaveURL(new RegExp(`${hash}$`));
    await expect(sheet).toHaveCount(0);
    await expect.poll(() => scrollY(page)).toBe(0);
  }
});

test('Handy: Detail innerhalb derselben Ansicht setzt die Scrollposition nicht zurück', async ({
  page,
}) => {
  await page.goto('/#/todos/alle');
  await page.waitForLoadState('networkidle');
  await scrollTo(page, 300);
  expect(await scrollY(page)).toBeGreaterThan(0);
  await page.evaluate("window.location.hash = '#/todos/alle/T01'");
  await page.waitForTimeout(200);
  expect(await scrollY(page)).toBeGreaterThan(0);
});

test('Handy: Tastaturhinweise sind ausgeblendet', async ({ page }) => {
  await page.goto('/#/todos/alle/T01');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByText('Strg+Enter speichert')).toBeHidden();
  await expect(page.locator('kbd:visible')).toHaveCount(0);
});

test('Handy: die ersten To-dos stehen ohne Scrollen im Bild', async ({ page }) => {
  await page.goto('/#/todos');
  await expect(page.locator('[data-todo-id]').nth(1)).toBeInViewport({ ratio: 1 });
});

test('Handy: Filter öffnet das Panel direkt unter dem Knopf', async ({ page }) => {
  await page.goto('/#/todos');
  const button = page.getByRole('button', { name: /^Filter/ });
  await button.click();
  const panel = page.locator('#todo-filter');
  await expect(panel).toBeVisible();
  const [b, p] = [await button.boundingBox(), await panel.boundingBox()];
  expect(b && p && p.y - (b.y + b.height)).toBeLessThan(40);
  expect(p && p.y).toBeLessThan(812);
});

test('Handy: Tour ohne Tastenkürzel, mit Tipp-Anleitung und kompakter Karte', async ({ page }) => {
  await page.goto('/#/einstellungen');
  await page.getByRole('button', { name: 'Tour starten' }).last().click();
  const dialog = page.getByRole('dialog', { name: 'Kurz erklärt' });
  await expect(dialog).toBeVisible();
  const weiter = dialog.getByRole('button', { name: 'Weiter' });

  const seen: string[] = [];
  for (let i = 0; i < 12 && (await weiter.isVisible()); i++) {
    seen.push((await dialog.textContent()) ?? '');
    // Karte höchstens etwa 45 % der Höhe.
    const box = await dialog.boundingBox();
    expect(box && box.height).toBeLessThanOrEqual(812 * 0.46);
    const title = (await dialog.getByRole('heading').textContent()) ?? '';
    if (title === 'Neues To-do') {
      // Mobil mit Ziel: dem Knopf „Neues To-do“, nicht dem (ausgeblendeten) Tastenkürzel-Knopf.
      await expect(page.getByTestId('tour-spotlight')).toBeVisible();
      await expect(dialog).not.toContainText('Taste');
    }
    await weiter.click();
  }
  expect(seen.some((t) => t.includes('Tippe auf den Kreis'))).toBe(true);
  expect(seen.some((t) => t.includes('Neues To-do · '))).toBe(false);
  expect(seen.every((t) => !/Strg|Taste n|j und k/.test(t))).toBe(true);
});

test.describe('Touch', () => {
  test.use({ isMobile: true });

  test('Handy: Tippen auf ein Segment zeigt den Titel des To-dos, ohne das Ziel aufzuklappen', async ({
    page,
  }) => {
    await page.goto('/#/todos');
    const goals = page.locator('[data-tour="goals"]');
    await goals.getByRole('button', { name: /Schlüsselziele/ }).tap();
    const segment = goals.locator('[data-segment]').first();
    await segment.scrollIntoViewIfNeeded();
    await segment.tap();
    const tip = goals.locator('span[aria-hidden="true"]', { hasText: /^T\d+ / });
    await expect(tip.first()).toBeVisible();
    await expect(goals.locator('li > button[aria-expanded="true"]')).toHaveCount(0);
    // Tippen außerhalb schließt.
    await page.getByRole('heading', { name: 'To-dos', level: 1 }).tap();
    await expect(tip.first()).toBeHidden();
  });
});
