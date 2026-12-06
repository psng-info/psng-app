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
