import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthState } from '@/auth/useAuth';
import { AdapterProvider } from '@/data/AdapterContext';
import { SHEET_IDS } from '@/data/config';
import { DemoAdapter } from '@/data/sheets/DemoAdapter';
import { SheetsError } from '@/data/sheets/SheetsAdapter';
import { makePerson, type Role } from '@/domain/people';
import { CurrentUserContext } from '@/features/access/CurrentUser';
import { TimelineView } from './TimelineView';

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

const ROWS = [
  ['ID', 'Start', 'Ende', 'Titel', 'Zeile', 'Status', 'Größe', 'Quelle', 'Link', 'Notiz'],
  ['TL01', '15.01.2027', '', 'Beispiel-Retreat', 'Events', 'offen', '3', 'Test', '', 'Erfunden'],
  ['TL02', '10.02.2027', '', 'Beispiel-Teamthema', 'Team Dynamics', 'geplant', '1', '', '', ''],
];

/** Timeline-Sheet durch erfundene Zeilen (oder einen Fehler) ersetzen, alles andere bleibt Demo. */
function mockTimeline(result: () => Promise<string[][][]>) {
  // eslint-disable-next-line @typescript-eslint/unbound-method
  const real = DemoAdapter.prototype.batchGet;
  return vi.spyOn(DemoAdapter.prototype, 'batchGet').mockImplementation(function (
    this: DemoAdapter,
    id,
    r,
  ) {
    return id === SHEET_IDS.timeline ? result() : real.call(this, id, r);
  });
}

function setup(roles: Role[]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const person = makePerson({ name: 'Demo', kuerzel: 'DM', emails: ['demo@example.org'], roles });
  render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={auth}>
        <AdapterProvider>
          <CurrentUserContext.Provider
            value={{ user: { ...person, email: 'demo@example.org' }, team: [person] }}
          >
            <TimelineView />
          </CurrentUserContext.Provider>
        </AdapterProvider>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 22, 10));
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('TimelineView', () => {
  it('ohne Rolle koordination wird das Timeline-Sheet nie gelesen', async () => {
    const spy = mockTimeline(() => Promise.resolve([ROWS]));
    setup(['kern']);
    await waitFor(() =>
      expect(spy.mock.calls.some(([id]) => id === SHEET_IDS.lectures)).toBe(true),
    );
    expect(spy.mock.calls.some(([id]) => id === SHEET_IDS.timeline)).toBe(false);
  });

  it('zeigt Punkte, ein Klick öffnet das Detail', async () => {
    mockTimeline(() => Promise.resolve([ROWS]));
    setup(['kern', 'koordination']);
    fireEvent.click(await screen.findByRole('button', { name: /Beispiel-Retreat/ }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Beispiel-Retreat');
    expect(dialog).toHaveTextContent('groß');
    expect(dialog).toHaveTextContent('Erfunden');
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('ab 1024 px: Zeitstrahl mit Engpass, Detail darunter, Esc schließt', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    mockTimeline(() => Promise.resolve([ROWS]));
    setup(['kern', 'koordination']);
    const entry = await screen.findByRole('button', {
      name: /Beispiel-Retreat, 15\.01\.2027, offen, Events/,
    });
    expect(screen.getByText('Eng wird es: Januar (3)')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Events' })).toBeInTheDocument();
    fireEvent.click(entry);
    expect(screen.getByRole('complementary', { name: 'Detail' })).toHaveTextContent('Erfunden');
    expect(entry).toHaveAttribute('aria-pressed', 'true');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('complementary', { name: 'Detail' })).toBeNull();
  });

  it('Team Dynamics ist erst nach dem Einschalten sichtbar', async () => {
    mockTimeline(() => Promise.resolve([ROWS]));
    setup(['kern', 'koordination']);
    await screen.findByRole('button', { name: /Beispiel-Retreat/ });
    expect(screen.queryByText('Beispiel-Teamthema')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
    fireEvent.click(screen.getByRole('button', { name: 'Team Dynamics' }));
    expect(screen.getByText('Beispiel-Teamthema')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Filter zurücksetzen' })).toBeInTheDocument();
  });

  it('ohne Spalte Weg gibt es keinen Abschnitt Wege', async () => {
    mockTimeline(() => Promise.resolve([ROWS]));
    setup(['kern', 'koordination']);
    await screen.findByRole('button', { name: /Beispiel-Retreat/ });
    expect(screen.queryByRole('heading', { name: /^Wege ab/ })).toBeNull();
  });

  it('mit Spalte Weg: eigener Abschnitt, Klick öffnet das Detail mit Weg', async () => {
    const [head = [], ...rows] = ROWS;
    const step = ['TL03', '01.07.2027', '', 'Beispiel-Schritt', 'Verein', 'offen', '3'];
    mockTimeline(() =>
      Promise.resolve([
        [[...head, 'Weg'], ...rows.map((r) => [...r, '']), [...step, '', '', '', 'Beispielweg']],
      ]),
    );
    setup(['kern', 'koordination']);
    expect(await screen.findByRole('heading', { name: 'Wege ab Juli 2027' })).toBeInTheDocument();
    expect(screen.queryByText(/Juli \(3\)/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Beispiel-Schritt/ }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Weg');
    expect(dialog).toHaveTextContent('Beispielweg');
  });

  it('Fehler zeigt einen Hinweis ohne Zellinhalte', async () => {
    mockTimeline(() => Promise.reject(new SheetsError('forbidden', 'Keine Freigabe.')));
    setup(['kern', 'koordination']);
    expect(await screen.findByRole('alert')).toHaveTextContent('Timeline-Sheet nicht erreichbar');
    expect(screen.queryByText(/Beispiel-Retreat/)).toBeNull();
  });
});
