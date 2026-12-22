import { expect, test } from '@playwright/test';

// Die Demo-Daten gehen von heute = 26.11.2026 aus. Der Demo-Nutzer hat u. a. die Rollen koordination, admin, bpsa.
// Desktop (1280 px): Detail steht in der rechten Spalte.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 10, 26, 10, 0));
});

test('Klickpfad: Meine, Alle, Status, Detail, Abhaken mit Rückgängig, Owner', async ({ page }) => {
  // Startseite ist „Meine“, auch bei unbekannter Route.
  await page.goto('/#/gibtsnicht');
  const switcher = page.getByRole('navigation', { name: 'Ansicht der To-dos' });
  await expect(page.getByRole('heading', { name: 'To-dos', level: 1 })).toBeVisible();
  await expect(switcher.getByRole('link', { name: /^Meine/ })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(page.locator('[data-todo-id="T116"]')).toBeVisible();
  await expect(page.locator('[data-todo-id="T104"]')).toHaveCount(0);

  // Umschalten auf Alle.
  await switcher.getByRole('link', { name: /^Alle/ }).click();
  await expect(page).toHaveURL(/#\/todos\/alle$/);
  await expect(page.locator('[data-todo-id="T104"]')).toBeVisible();
  await expect(page.locator('[data-todo-id]')).toHaveCount(28);

  // Status „Überfällig“, die Filter liegen hinter dem Knopf.
  await page.getByRole('button', { name: /^Filter/ }).click();
  const status = page
    .getByRole('group', { name: 'Filter' })
    .getByRole('combobox', { name: 'Status' });
  await status.selectOption('late');
  await expect(page.locator('[data-todo-id]')).toHaveCount(3);
  await status.selectOption('');
  await expect(page.locator('[data-todo-id]')).toHaveCount(28);

  // Zeile öffnen zeigt das Detail rechts.
  await page.locator('[data-todo-id="T116"] [data-todo-open]').click();
  await expect(page).toHaveURL(/#\/todos\/alle\/T116$/);
  const detail = page.getByRole('complementary', { name: 'Detail' });
  await expect(
    detail.getByRole('heading', { name: 'Heute fälliges Beispiel-To-do' }),
  ).toBeVisible();

  // Owner setzen (die Demo-Daten haben die Spalte Owner).
  await detail.getByLabel('Owner ändern').selectOption({ label: 'Meta Beispiel (MT)' });
  await expect(page.getByText('„Heute fälliges Beispiel-To-do“: Owner Meta')).toBeVisible();
  await expect(detail.getByLabel('Owner ändern')).toHaveValue('MT');

  // Abhaken, Hinweis, Rückgängig.
  await detail.getByRole('button', { name: /Abhaken/ }).click();
  const toast = page
    .getByRole('status')
    .filter({ hasText: '„Heute fälliges Beispiel-To-do“ erledigt' });
  await expect(toast).toBeVisible();
  await expect(detail.getByRole('button', { name: 'Wieder öffnen' })).toBeVisible();
  await toast.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(
    page.getByText('Rückgängig: „Heute fälliges Beispiel-To-do“ wieder offen'),
  ).toBeVisible();
  await expect(detail.getByRole('button', { name: /Abhaken/ })).toBeVisible();

  // Esc schließt das Detail.
  await page.keyboard.press('Escape');
  await expect(detail.getByText('To-do auswählen')).toBeVisible();
  await expect(page).toHaveURL(/#\/todos\/alle$/);
});

test('Abhaken in der Liste: Zeile wandert nach Erledigt', async ({ page }) => {
  await page.goto('/#/todos/alle');
  await page.getByRole('checkbox', { name: /Als erledigt markieren: T116/ }).click();
  await expect(page.getByText('„Heute fälliges Beispiel-To-do“ erledigt')).toBeVisible();
  const done = page.getByRole('region', { name: /^Erledigt/ });
  await expect(done.locator('[data-todo-id="T116"]')).toBeVisible();
});

test('Rückgängig im Rahmen: abhaken, Knopf in der Seitenleiste, Zeile wieder offen', async ({
  page,
}) => {
  await page.goto('/#/todos/alle');
  const frame = page.getByRole('complementary').getByRole('button', { name: /^Rückgängig/ });
  await expect(frame).toBeDisabled();

  await page.getByRole('checkbox', { name: /Als erledigt markieren: T116/ }).click();
  await expect(
    page.getByText('„Heute fälliges Beispiel-To-do“ erledigt', { exact: true }),
  ).toBeVisible();
  await expect(frame).toBeEnabled();
  await expect(frame).toHaveAccessibleName('Rückgängig: „Heute fälliges Beispiel-To-do“ erledigt');
  await frame.click();
  await expect(
    page.getByText('Rückgängig: „Heute fälliges Beispiel-To-do“ wieder offen'),
  ).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /Als erledigt markieren: T116/ })).toBeVisible();
  await expect(frame).toBeDisabled();
});

test('Neues To-do anlegen und mit Strg+Z wieder entfernen', async ({ page }) => {
  await page.goto('/#/todos/alle');
  await expect(page.locator('[data-todo-id]').first()).toBeVisible();
  await page.getByRole('button', { name: 'Neues To-do' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('To-do', { exact: true }).fill('Flyer prüfen');
  await sheet.getByRole('button', { name: 'Anlegen' }).click();
  await expect(page.getByText('„Flyer prüfen“ angelegt')).toBeVisible();
  await expect(page.locator('[data-todo-id="T118"]')).toBeVisible();

  await page.getByRole('main').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('Control+z');
  await expect(page.getByText('Rückgängig: „Flyer prüfen“ wieder entfernt')).toBeVisible();
  await expect(page.locator('[data-todo-id="T118"]')).toHaveCount(0);
  await expect(page.locator('[data-todo-id]')).toHaveCount(28);
});

test('Alter Link #/meine leitet auf #/todos um', async ({ page }) => {
  await page.goto('/#/meine');
  await expect(page).toHaveURL(/#\/todos$/);
  await expect(page.getByRole('heading', { name: 'To-dos', level: 1 })).toBeVisible();
  await expect(
    page.getByRole('navigation', { name: 'Hauptnavigation', exact: true }).getByRole('link', {
      name: 'Meine',
    }),
  ).toHaveCount(0);
});

test('BPSA-Zeile steht eingerückt unter der verknüpften PSNG-Zeile; auch geparkt', async ({
  page,
}) => {
  await page.goto('/#/todos');
  await expect(page.locator('[data-todo-id="T116"]')).toBeVisible();
  const ids: (string | null)[] = [];
  for (const row of await page.locator('[data-todo-id]').all()) {
    ids.push(await row.getAttribute('data-todo-id'));
  }
  expect(ids.indexOf('B02')).toBe(ids.indexOf('T116') + 1);
  // BPSA nur lesen: keine Checkbox.
  await expect(page.locator('[data-todo-id="B02"]').getByRole('checkbox')).toHaveCount(0);

  await expect(page.locator('[data-todo-id="T18"]')).toHaveCount(0);
  await page.getByRole('button', { name: /^Filter/ }).click();
  await page.getByLabel('auch geparkt').check();
  await expect(page.locator('[data-todo-id="T18"]')).toBeVisible();
});

test('Neues To-do anlegen: Owner vorausgefüllt, danach geöffnet', async ({ page }) => {
  await page.goto('/#/todos/alle');
  await page.getByRole('button', { name: 'Neues To-do' }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByLabel('Owner')).toHaveValue('DM');
  await sheet.getByLabel('To-do', { exact: true }).fill('Poster für Dezember drucken');
  await sheet.getByLabel('Prio').selectOption('A');
  await sheet.getByRole('button', { name: 'Anlegen' }).click();
  await expect(sheet.getByText('Prio A braucht eine Deadline.')).toBeVisible();
  await sheet.getByLabel('Deadline').fill('2026-12-02');
  await sheet.getByRole('button', { name: 'Anlegen' }).click();
  await expect(page.getByText('„Poster für Dezember drucken“ angelegt')).toBeVisible();
  await expect(page).toHaveURL(/#\/todos\/alle\/T118$/);
  await expect(page.locator('[data-todo-id="T118"]')).toBeVisible();
});

test('Tastatur: j wählt, x hakt ab, / sucht, ? zeigt die Übersicht', async ({ page }) => {
  await page.goto('/#/todos/alle');
  await expect(page.locator('[data-todo-id]').first()).toBeVisible();
  await page.keyboard.press('j');
  const first = page.locator('[data-todo-open]').first();
  await expect(first).toBeFocused();
  const firstId = await page.locator('[data-todo-id]').first().getAttribute('data-todo-id');
  await page.keyboard.press('x');
  const toast = page.getByRole('status').filter({ hasText: /“ erledigt/ });
  await expect(toast).toBeVisible();
  await expect(
    page.getByRole('region', { name: /^Erledigt/ }).locator(`[data-todo-id="${firstId}"]`),
  ).toBeVisible();
  // Der Fokus bleibt in der Liste, auf der Nachbarzeile.
  await expect(page.locator('[data-todo-open]:focus')).toHaveCount(1);
  await page.keyboard.press('z');
  await expect(toast).toHaveCount(0);
  await page.keyboard.press('/');
  await expect(page.getByRole('searchbox', { name: 'Suche' })).toBeFocused();
  await page.keyboard.press('Escape');
  await page.getByRole('searchbox', { name: 'Suche' }).blur();
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog', { name: 'Tastenkürzel' })).toBeVisible();
});
