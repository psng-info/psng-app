/// <reference lib="dom" />
import { devices, expect, test } from '@playwright/test';

// Handy mit „Desktopwebsite“: Der Browser ignoriert die viewport-Angabe. Hier nehmen wir sie dafür heraus.
const { userAgent, viewport, screen, isMobile, hasTouch, deviceScaleFactor } = {
  screen: { width: 412, height: 915 },
  ...devices['Pixel 7'],
};
test.use({
  userAgent,
  viewport,
  screen,
  isMobile,
  hasTouch,
  deviceScaleFactor,
  serviceWorkers: 'block',
});

test('Handy in Desktop-Ansicht: Schrift und Handy-Layout bleiben normal groß', async ({ page }) => {
  await page.route(
    (url) => url.pathname === '/',
    async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replace(/<meta\s+name="viewport"[^>]*>/, '');
      await route.fulfill({ response, body });
    },
  );
  await page.goto('/#/talks');
  await expect(page.getByRole('heading', { level: 1, name: 'Talks' })).toBeVisible();

  const m = await page.evaluate(() => ({
    factor: document.documentElement.clientWidth / window.screen.width,
    font: parseFloat(getComputedStyle(document.documentElement).fontSize),
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  }));
  expect(m.factor).toBeGreaterThan(2);
  expect(m.font).toBeCloseTo(16 * m.factor, 0);
  expect(m.overflow).toBeLessThanOrEqual(1);

  // Handy-Layout: „Details“ steht in voller Breite unter dem nächsten Talk.
  const box = await page.getByRole('button', { name: 'Details' }).first().boundingBox();
  expect(box?.width).toBeGreaterThan(300 * m.factor);

  // Bottom-Sheet passt auf den Bildschirm.
  await page.getByRole('button', { name: 'Details' }).first().click();
  const sheet = await page.getByRole('dialog').boundingBox();
  const height = await page.evaluate(() => window.innerHeight);
  expect(sheet?.height).toBeLessThan(height);
});
