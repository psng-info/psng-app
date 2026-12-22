import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TodoScope } from '@/app/router';
import { UndoProvider } from '@/app/undo';
import { AuthContext, type AuthState } from '@/auth/useAuth';
import { AdapterProvider } from '@/data/AdapterContext';
import { DemoAdapter } from '@/data/sheets/DemoAdapter';
import { SheetsError } from '@/data/sheets/SheetsAdapter';
import { makePerson } from '@/domain/people';
import { CurrentUserContext } from '@/features/access/CurrentUser';
import { TodosView } from './TodosView';

const auth: AuthState = {
  status: 'signed_in',
  email: 'demo@example.org',
  error: null,
  isDemo: true,
  preload: () => undefined,
  signIn: () => Promise.resolve(),
  signOut: () => Promise.resolve(),
  getToken: () => Promise.resolve('t'),
};

/** Demo-Nutzer wie in der Demo: Koordination, BPSA, Kürzel DM. Meta Beispiel (MT) steht im Team. */
function setup(opts: { scope?: TodoScope; param?: string } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const person = makePerson({
    name: 'Demo',
    kuerzel: 'DM',
    emails: ['demo@example.org'],
    roles: ['kern', 'koordination', 'bpsa'],
  });
  const meta = makePerson({ name: 'Meta Beispiel', kuerzel: 'MT', roles: ['kern'] });
  const user = { ...person, email: 'demo@example.org' };
  render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={auth}>
        <AdapterProvider>
          <CurrentUserContext.Provider value={{ user, team: [person, meta] }}>
            <UndoProvider>
              <TodosView
                scope={opts.scope ?? 'meine'}
                {...(opts.param ? { param: opts.param } : {})}
              />
            </UndoProvider>
          </CurrentUserContext.Provider>
        </AdapterProvider>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
}

const rows = (): NodeListOf<Element> => document.querySelectorAll('[data-todo-id]');
const loaded = () => screen.findByRole('button', { name: /Schlüsselziele/ });
/** Filter liegen hinter dem Knopf „Filter“. */
const openFilters = (): void =>
  void fireEvent.click(screen.getByRole('button', { name: /^Filter( \d+ aktiv)?$/ }));

/** Desktop: die Detailspalte steht neben der Liste, nicht im Bottom-Sheet. */
function desktop(): void {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) =>
      ({
        matches: query.includes('min-width: 1024px'),
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  );
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 10, 26, 10));
});
afterEach(() => {
  window.localStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
  window.location.hash = '';
});

describe('TodosView', () => {
  it('Meine zeigt die eigenen, Alle alle; der Umschalter zeigt offene Zahlen', async () => {
    setup();
    await loaded();
    const nav = screen.getByRole('navigation', { name: 'Ansicht der To-dos' });
    expect(within(nav).getByRole('link', { name: /Meine/ })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(nav).getByRole('link', { name: 'Meine 14' })).toBeInTheDocument();
    // Alle zählt dieselben Status und Zeilen wie Meine (inkl. 4 BPSA-Zeilen), Meine ist nie größer.
    expect(within(nav).getByRole('link', { name: 'Alle 28' })).toBeInTheDocument();
    expect(rows()).toHaveLength(14);
    // Verknüpftes BPSA-To-do steht unter der PSNG-Zeile und nicht noch einmal separat.
    expect(document.querySelectorAll('[data-todo-id="B02"]')).toHaveLength(1);
  });

  it('Alle: Gruppen nach Fälligkeit; Filter hinter dem Knopf, der die Zahl aktiver zeigt', async () => {
    desktop();
    setup({ scope: 'alle' });
    await loaded();
    expect(screen.queryByRole('group', { name: 'Filter' })).toBeNull();
    openFilters();
    const status = within(screen.getByRole('group', { name: 'Filter' })).getByRole('combobox', {
      name: 'Status',
    });
    expect(within(status).getByRole('option', { name: 'Überfällig (3)' })).toBeInTheDocument();
    expect(rows()).toHaveLength(28);
    expect(screen.getByRole('heading', { name: /Überfällig/, level: 2 })).toBeInTheDocument();

    fireEvent.change(status, { target: { value: 'late' } });
    expect(rows()).toHaveLength(3);
    // Zugeklappt bleibt sichtbar, dass ein Filter aktiv ist.
    openFilters();
    expect(screen.getByRole('button', { name: 'Filter 1 aktiv' })).toBeInTheDocument();
    openFilters();
    fireEvent.change(screen.getByRole('combobox', { name: 'Status' }), { target: { value: '' } });
    expect(rows()).toHaveLength(28);
  });

  it('Schlüsselziele sind standardmäßig zu, merken sich den Zustand und klappen ihre To-dos auf', async () => {
    setup({ scope: 'alle' });
    const toggle = await screen.findByRole('button', { name: /Schlüsselziele Q4/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(window.localStorage.getItem('psng-goals-open-v3')).toBe('1');
    expect(screen.getByRole('img', { name: 'Onboarding: 5 von 12 erledigt' })).toBeInTheDocument();
    // Zielzeile klappt die zugehörigen To-dos auf, Klick darauf öffnet das Detail.
    const goal = screen.getByRole('button', { name: /Onboarding.*Beispiel-To-do T02/ });
    expect(goal).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(goal);
    expect(goal).toHaveAttribute('aria-expanded', 'true');
    const children = screen.getByRole('list', { name: 'To-dos zu Onboarding' });
    expect(within(children).getAllByRole('button').length).toBeGreaterThan(0);
    fireEvent.click(within(children).getAllByRole('button')[0] as HTMLElement);
    expect(window.location.hash).toMatch(/^#\/todos\/alle\/T\d+/);
    fireEvent.click(toggle);
    expect(window.localStorage.getItem('psng-goals-open-v3')).toBe('0');
  });

  it('Schlüsselziele stehen auch in „Meine“, mit allen To-dos des Ziels', async () => {
    setup({ scope: 'meine' });
    fireEvent.click(await screen.findByRole('button', { name: /Schlüsselziele Q4/ }));
    expect(screen.getByRole('img', { name: 'Onboarding: 5 von 12 erledigt' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Onboarding.*Beispiel-To-do T02/ }));
    expect(screen.getByRole('list', { name: 'To-dos zu Onboarding' })).toBeInTheDocument();
  });

  it('Klick auf eine Zeile öffnet das Detail über die URL', async () => {
    setup({ scope: 'alle' });
    await loaded();
    fireEvent.click(document.querySelector('[data-todo-id="T104"] [data-todo-open]') as Element);
    expect(window.location.hash).toBe('#/todos/alle/T104');
  });

  it('Zeile zeigt Titel, Person und Fälligkeit, keine ID und keinen Bereich', async () => {
    setup({ scope: 'alle' });
    await loaded();
    const row = document.querySelector('[data-todo-id="T116"] [data-todo-open]');
    expect(row).toHaveTextContent('Heute fälliges Beispiel-To-do');
    expect(row).toHaveTextContent('Demo, Meta');
    expect(row).toHaveTextContent('heute');
    expect(row).not.toHaveTextContent(/T116|B02|BPSA|Prio/);
  });

  it('Detail (Desktop) zeigt Felder, Owner-Auswahl und Notiz', async () => {
    desktop();
    setup({ scope: 'alle', param: 'T116' });
    const detail = await screen.findByRole('complementary', { name: 'Detail' });
    expect(
      within(detail).getByRole('heading', { name: 'Heute fälliges Beispiel-To-do' }),
    ).toBeInTheDocument();
    expect(within(detail).getByRole('button', { name: /Abhaken/ })).toBeInTheDocument();
    expect(within(detail).getByLabelText('Owner ändern')).toHaveValue('DM, MT');
    expect(within(detail).getByLabelText('Owner ändern')).toHaveDisplayValue('Demo, Meta');
    expect(within(detail).getByRole('link', { name: /Im Sheet öffnen/ })).toHaveAttribute(
      'href',
      expect.stringContaining('range=A'),
    );
  });

  it('Detail ohne Auswahl: Hinweis „To-do auswählen“', async () => {
    desktop();
    setup({ scope: 'alle' });
    expect(await screen.findByText('To-do auswählen')).toBeInTheDocument();
  });

  it('Detail (mobil) öffnet als Bottom-Sheet', async () => {
    setup({ param: 'T116' });
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText('Heute fälliges Beispiel-To-do')).toBeInTheDocument();
  });

  it('Owner setzen schreibt eine Zelle in die Spalte Owner', async () => {
    desktop();
    setup({ scope: 'alle', param: 'T116' });
    const cell = vi.spyOn(DemoAdapter.prototype, 'updateCell');
    const select = await screen.findByLabelText('Owner ändern');
    fireEvent.change(select, { target: { value: 'MT' } });
    await waitFor(() => expect(cell).toHaveBeenCalledTimes(1));
    expect(cell.mock.calls[0]?.[2]).toBe('MT');
    expect(
      await screen.findByText('„Heute fälliges Beispiel-To-do“: Owner Meta'),
    ).toBeInTheDocument();
  });

  it('Abhaken: Zeile wandert nach Erledigt, Hinweis mit Rückgängig schreibt den Status zurück', async () => {
    setup({ scope: 'alle' });
    const cell = vi.spyOn(DemoAdapter.prototype, 'updateCell');
    fireEvent.click(await screen.findByRole('checkbox', { name: /Als erledigt markieren: T116/ }));
    await waitFor(() => expect(cell).toHaveBeenCalledTimes(3));
    const toast = await screen.findByText('„Heute fälliges Beispiel-To-do“ erledigt');
    expect(toast).toBeInTheDocument();
    // Bleibt sichtbar, jetzt unter „Erledigt“.
    const done = screen.getByRole('heading', { name: /Erledigt/, level: 2 });
    expect(done.closest('section')?.querySelector('[data-todo-id="T116"]')).not.toBeNull();

    cell.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));
    await waitFor(() => expect(cell).toHaveBeenCalledTimes(3));
    expect(cell.mock.calls[0]?.[2]).toBe('offen');
    expect(
      await screen.findByText('Rückgängig: „Heute fälliges Beispiel-To-do“ wieder offen'),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('checkbox', { name: /Als erledigt markieren: T116/ })).toBeVisible(),
    );
  });

  it('Fehler beim Abhaken: Rollback und Meldung ohne Zellinhalt', async () => {
    setup({ scope: 'alle' });
    vi.spyOn(DemoAdapter.prototype, 'updateCell').mockRejectedValue(
      new SheetsError(
        'row_missing',
        'Zeile für T116 nicht gefunden. Neu laden und nochmal versuchen.',
      ),
    );
    fireEvent.click(await screen.findByRole('checkbox', { name: /Als erledigt markieren: T116/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Zeile für T116 nicht gefunden');
    expect(
      await screen.findByRole('checkbox', { name: /Als erledigt markieren: T116/ }),
    ).not.toBeChecked();
  });

  it('Suche und Erledigte zeigen (Alle)', async () => {
    desktop();
    setup({ scope: 'alle' });
    await loaded();
    const search = screen.getByRole('searchbox', { name: 'Suche' });
    fireEvent.change(search, { target: { value: 'Marquardt' } });
    expect(rows()).toHaveLength(1);
    fireEvent.change(search, { target: { value: '' } });
    openFilters();
    fireEvent.click(screen.getByLabelText('Erledigte zeigen'));
    expect(rows().length).toBeGreaterThan(24);
  });

  it('Meine: auch geparkt blendet geparkte ein', async () => {
    desktop();
    setup();
    await loaded();
    expect(document.querySelector('[data-todo-id="T18"]')).toBeNull();
    openFilters();
    fireEvent.click(screen.getByLabelText('auch geparkt'));
    expect(document.querySelector('[data-todo-id="T18"]')).not.toBeNull();
  });

  it('Neues To-do: Owner mit eigenem Kürzel vorausgefüllt, Validierung, dann anlegen', async () => {
    setup();
    const append = vi.spyOn(DemoAdapter.prototype, 'append');
    await loaded();
    fireEvent.click(screen.getByRole('button', { name: 'Neues To-do' }));
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByLabelText('Owner')).toHaveValue('DM');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Anlegen' }));
    expect(within(sheet).getByText('Bitte beschreiben, was zu tun ist.')).toBeInTheDocument();

    fireEvent.change(within(sheet).getByLabelText('To-do'), {
      target: { value: 'Poster drucken' },
    });
    fireEvent.change(within(sheet).getByLabelText('Prio'), { target: { value: 'A' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Anlegen' }));
    expect(within(sheet).getByText('Prio A braucht eine Deadline.')).toBeInTheDocument();
    expect(append).not.toHaveBeenCalled();

    fireEvent.change(within(sheet).getByLabelText('Prio'), { target: { value: 'B' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Anlegen' }));
    await waitFor(() => expect(append).toHaveBeenCalledTimes(1));
    const row = append.mock.calls[0]?.[2] as string[];
    expect(row[0]).toBe('T118');
    expect(row[1]).toBe('Poster drucken');
    expect(row).toContain('DM');
  });

  it('Tastenkürzel: ? zeigt die Übersicht, n legt neu an, / sucht', async () => {
    setup();
    await loaded();
    fireEvent.keyDown(window, { key: '?' });
    const help = await screen.findByRole('dialog', { name: 'Tastenkürzel' });
    fireEvent.keyDown(help, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    fireEvent.keyDown(window, { key: '/' });
    expect(screen.getByRole('searchbox', { name: 'Suche' })).toHaveFocus();
    // In Eingaben greifen die Kürzel nicht.
    fireEvent.keyDown(screen.getByRole('searchbox', { name: 'Suche' }), { key: 'n' });
    expect(screen.queryByRole('dialog')).toBeNull();

    (document.activeElement as HTMLElement).blur();
    fireEvent.keyDown(window, { key: 'n' });
    expect(await screen.findByRole('dialog', { name: /Neues To-do/ })).toBeInTheDocument();
  });
});
