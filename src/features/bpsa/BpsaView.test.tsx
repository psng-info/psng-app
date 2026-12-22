import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UndoProvider } from '@/app/undo';
import { AuthContext, type AuthState } from '@/auth/useAuth';
import { AdapterProvider } from '@/data/AdapterContext';
import { SHEET_IDS } from '@/data/config';
import { SheetsError } from '@/data/sheets/SheetsAdapter';
import { DemoAdapter } from '@/data/sheets/DemoAdapter';
import { makePerson, type Role } from '@/domain/people';
import { CurrentUserContext } from '@/features/access/CurrentUser';
import { TodosView } from '@/features/todos';
import { BpsaView } from './BpsaView';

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

function setup(roles: Role[], view: 'bpsa' | 'todos') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const person = makePerson({ name: 'Demo', kuerzel: 'DM', emails: ['demo@example.org'], roles });
  render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={auth}>
        <AdapterProvider>
          <CurrentUserContext.Provider
            value={{ user: { ...person, email: 'demo@example.org' }, team: [person] }}
          >
            <UndoProvider>{view === 'bpsa' ? <BpsaView /> : <TodosView />}</UndoProvider>
          </CurrentUserContext.Provider>
        </AdapterProvider>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 10, 26, 10));
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('BpsaView', () => {
  it('zeigt Zeilen ohne Schreibaktionen und mit Verknüpfung', async () => {
    setup(['kern', 'bpsa'], 'bpsa');
    await waitFor(() => expect(document.querySelector('[data-todo-id="B01"]')).not.toBeNull());
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByRole('button', { name: /Notiz/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Neues To-do' })).toBeNull();
    expect(screen.getByRole('link', { name: /Im Sheet bearbeiten/ })).toHaveAttribute(
      'rel',
      'noopener noreferrer',
    );
    // Verknüpfungen stehen im Detail, nicht in der Zeile.
    fireEvent.click(document.querySelector('[data-todo-id="B01"] [data-todo-open]') as Element);
    expect(await within(await screen.findByRole('dialog')).findByText('T52')).toBeInTheDocument();
  });

  it('ohne Rolle bpsa wird das BPSA-Sheet nie gelesen', async () => {
    const spy = vi.spyOn(DemoAdapter.prototype, 'batchGet');
    setup(['kern'], 'todos');
    await screen.findByRole('button', { name: /Schlüsselziele/ });
    expect(spy.mock.calls.some(([id]) => id === SHEET_IDS.bpsa)).toBe(false);
  });

  it('Fehler im BPSA-Sheet zeigen einen Hinweis ohne Zellinhalte', async () => {
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const real = DemoAdapter.prototype.batchGet;
    vi.spyOn(DemoAdapter.prototype, 'batchGet').mockImplementation(function (
      this: DemoAdapter,
      id,
      r,
    ) {
      return id === SHEET_IDS.bpsa
        ? Promise.reject(new SheetsError('forbidden', 'Keine Freigabe.'))
        : real.call(this, id, r);
    });
    setup(['kern', 'bpsa'], 'bpsa');
    expect(await screen.findByRole('alert')).toHaveTextContent('BPSA-Sheet nicht erreichbar');
    expect(screen.queryByText(/Beispiel-BPSA/)).toBeNull();
  });
});
