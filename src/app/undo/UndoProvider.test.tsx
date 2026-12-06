import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SheetsError } from '@/data/sheets/SheetsAdapter';
import { UndoButton } from './UndoButton';
import { useUndo, type UndoApi, type UndoEntry } from './UndoContext';
import { UNDO_LIMIT, UndoProvider } from './UndoProvider';

/** Gibt die API des Providers heraus, damit Tests sie direkt aufrufen können. */
function setup() {
  const ref: { api: UndoApi | null } = { api: null };
  function Probe() {
    ref.api = useUndo();
    return null;
  }
  render(
    <UndoProvider>
      <Probe />
      <UndoButton variant="bar" />
    </UndoProvider>,
  );
  return () => ref.api!;
}

const entry = (n: number, run: () => Promise<void> = () => Promise.resolve()): UndoEntry => ({
  label: `T${n} erledigt`,
  undoneLabel: `T${n} wieder offen`,
  run,
});

describe('UndoProvider', () => {
  it('leer: Knopf ausgegraut, undoLast tut nichts', async () => {
    const api = setup();
    expect(api().canUndo).toBe(false);
    expect(screen.getByRole('button', { name: 'Rückgängig' })).toBeDisabled();
    await act(() => api().undoLast());
    expect(screen.queryByRole('status')?.textContent).toBe('');
  });

  it('push zeigt den Hinweis, der Knopf im Rahmen nennt den jüngsten Eintrag', () => {
    const api = setup();
    act(() => api().push(entry(1)));
    expect(screen.getByRole('status')).toHaveTextContent('T1 erledigt');
    expect(screen.getByRole('button', { name: 'Rückgängig: T1 erledigt' })).toBeEnabled();
    expect(api().last?.label).toBe('T1 erledigt');
  });

  it('merkt sich höchstens 20 Einträge, die ältesten fallen weg', async () => {
    const api = setup();
    const runs: number[] = [];
    act(() => {
      for (let n = 1; n <= UNDO_LIMIT + 5; n++) {
        api().push(
          entry(n, () => {
            runs.push(n);
            return Promise.resolve();
          }),
        );
      }
    });
    for (let i = 0; i < UNDO_LIMIT + 5; i++) await act(() => api().undoLast());
    expect(runs).toHaveLength(UNDO_LIMIT);
    expect(runs[0]).toBe(UNDO_LIMIT + 5);
    expect(runs.at(-1)).toBe(6);
    expect(api().canUndo).toBe(false);
  });

  it('Erfolg: Hinweis „Rückgängig: …“, Eintrag weg, kein Wiederholen', async () => {
    const api = setup();
    const run = vi.fn(() => Promise.resolve());
    act(() => api().push(entry(7, run)));
    await act(() => api().undoLast());
    expect(run).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent('Rückgängig: T7 wieder offen');
    expect(api().canUndo).toBe(false);
  });

  it('der Knopf im Hinweis nimmt genau seinen Eintrag zurück, auch wenn danach ein neuerer dazukommt', async () => {
    const api = setup();
    let release: () => void = () => undefined;
    const first = vi.fn(() => new Promise<void>((r) => (release = r)));
    const second = vi.fn(() => Promise.resolve());
    act(() => api().push(entry(1, first)));
    fireEvent.click(screen.getByRole('status').querySelector('button')!);
    expect(first).toHaveBeenCalledTimes(1);
    act(() => api().push(entry(2, second)));
    act(() => release());
    // Eintrag 1 ist aus dem Stapel, Eintrag 2 (der jüngere) bleibt und ist jetzt der letzte.
    await waitFor(() => expect(api().last?.label).toBe('T2 erledigt'));
    expect(second).not.toHaveBeenCalled();
    await act(() => api().undoLast());
    expect(second).toHaveBeenCalledTimes(1);
    expect(first).toHaveBeenCalledTimes(1);
    expect(api().canUndo).toBe(false);
  });

  it('Konflikt: Meldung ohne Zellinhalt, Eintrag wird entfernt', async () => {
    const api = setup();
    const msg = 'Inzwischen im Sheet geändert. Nicht rückgängig gemacht.';
    act(() => {
      api().push(entry(1));
      api().push(entry(2, () => Promise.reject(new SheetsError('conflict', msg))));
    });
    await act(() => api().undoLast());
    expect(screen.getByRole('status')).toHaveTextContent(msg);
    expect(api().last?.label).toBe('T1 erledigt');
  });

  it('Netzwerkfehler: Meldung, Eintrag bleibt für einen neuen Versuch', async () => {
    const api = setup();
    let fail = true;
    act(() =>
      api().push(
        entry(1, () =>
          fail
            ? Promise.reject(new SheetsError('network', 'Keine Verbindung zu Google.'))
            : Promise.resolve(),
        ),
      ),
    );
    await act(() => api().undoLast());
    expect(screen.getByRole('status')).toHaveTextContent('Keine Verbindung zu Google.');
    expect(api().canUndo).toBe(true);
    fail = false;
    await act(() => api().undoLast());
    expect(api().canUndo).toBe(false);
  });

  it('unbekannter Fehler: allgemeine Meldung statt Fehlertext', async () => {
    const api = setup();
    act(() => api().push(entry(1, () => Promise.reject(new Error('Zelle enthielt Geheimes')))));
    await act(() => api().undoLast());
    const text = screen.getByRole('status').textContent ?? '';
    expect(text).toContain('Rückgängig ist fehlgeschlagen.');
    expect(text).not.toContain('Geheimes');
  });

  it('läuft schon ein Rückgängig, startet kein zweites', async () => {
    const api = setup();
    let release: () => void = () => undefined;
    const slow = vi.fn(() => new Promise<void>((r) => (release = r)));
    const other = vi.fn(() => Promise.resolve());
    act(() => {
      api().push(entry(1, other));
      api().push(entry(2, slow));
    });
    let first: Promise<void> = Promise.resolve();
    act(() => {
      first = api().undoLast();
    });
    await act(() => api().undoLast());
    expect(slow).toHaveBeenCalledTimes(1);
    expect(other).not.toHaveBeenCalled();
    await act(async () => {
      release();
      await first;
    });
    expect(api().last?.label).toBe('T1 erledigt');
  });

  it('Strg/Cmd+Z macht rückgängig, nicht aber in Eingabefeldern', async () => {
    const api = setup();
    const run = vi.fn(() => Promise.resolve());
    act(() => api().push(entry(1, run)));
    const input = document.createElement('input');
    document.body.append(input);
    fireEvent.keyDown(input, { key: 'z', ctrlKey: true });
    expect(run).not.toHaveBeenCalled();
    input.remove();
    fireEvent.keyDown(document.body, { key: 'z', metaKey: true });
    await waitFor(() => expect(run).toHaveBeenCalledTimes(1));
  });

  it('notify zeigt einen allgemeinen Hinweis', () => {
    const api = setup();
    act(() => api().notify('Gespeichert'));
    expect(screen.getByRole('status')).toHaveTextContent('Gespeichert');
  });
});
