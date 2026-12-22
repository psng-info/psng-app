import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildPeople } from '@/domain/hr';
import { TODAY, raw } from '@/domain/hr/test-helpers';
import { PersonDetail } from './PersonDetail';

function person() {
  const p = buildPeople(
    raw([{ Vorname: 'Mia', Nachname: 'Beispiel', 'Pipeline-Status': 'Neu eingegangen' }]),
    TODAY,
  )[0];
  if (!p) throw new Error('keine Person');
  return p;
}

function renderDetail(online: boolean) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online);
  render(
    <PersonDetail
      person={person()}
      today={TODAY}
      onEdit={() => undefined}
      onStatus={() => undefined}
      onReview={() => undefined}
      onAddNote={() => Promise.resolve()}
      inSheet={false}
      onClose={() => undefined}
    />,
  );
}

afterEach(() => vi.restoreAllMocks());

function withNotes(n: number, extra: Record<string, string> = {}) {
  const rows = Array.from({ length: n }, (_, i) => [
    `0${i + 1}.11.2026`,
    'Mia Beispiel',
    '',
    `Text ${i + 1}`,
    'Lennert',
  ]);
  const p = buildPeople(
    raw([{ Vorname: 'Mia', Nachname: 'Beispiel', ...extra }], {
      notizen: [['Datum', 'Person', 'Quelle', 'Notiz', 'Von'], ...rows],
    }),
    TODAY,
  )[0];
  if (!p) throw new Error('keine Person');
  return p;
}

function renderNotes(
  n: number,
  onAdd = vi.fn(() => Promise.resolve()),
  extra: Record<string, string> = {},
) {
  render(
    <PersonDetail
      person={withNotes(n, extra)}
      today={TODAY}
      onEdit={() => undefined}
      onStatus={() => undefined}
      onReview={() => undefined}
      onAddNote={onAdd}
      inSheet={false}
      onClose={() => undefined}
    />,
  );
  return onAdd;
}

describe('PersonDetail', () => {
  it('online: Häkchen der Checkliste sind bedienbar', () => {
    renderDetail(true);
    expect(screen.getAllByRole('checkbox').some((c) => !c.hasAttribute('disabled'))).toBe(true);
  });

  it('offline: Häkchen, Ergebnis und Status sind gesperrt (keine Schreibaktion, die hängen bleibt)', () => {
    renderDetail(false);
    const boxes = screen.getAllByRole('checkbox');
    expect(boxes.length).toBeGreaterThan(0);
    for (const b of boxes) expect(b).toBeDisabled();
    for (const b of screen.queryAllByRole('button', { name: /Ergebnis/ })) expect(b).toBeDisabled();
    expect(screen.getByRole('button', { name: /Status ändern/ })).toBeDisabled();
  });

  it('Kommentar steht ungekürzt da, auch neben Notizen', () => {
    const text = '01.11.: Start. 05.11.: Treffen. 07.12.: Pausiert, meldet sich wieder.';
    renderNotes(1, undefined, { Kommentar: text });
    expect(screen.getByText('Text 1')).toBeInTheDocument();
    expect(screen.getByText(text)).not.toHaveClass('line-clamp-4');
    expect(screen.queryByText('Noch keine Notizen.')).toBeNull();
  });
  it('Notizen: neueste zuerst, nach 3 Einträgen „Alle n Notizen zeigen“', () => {
    renderNotes(5);
    expect(screen.getAllByText(/^Text \d$/).map((e) => e.textContent)).toEqual([
      'Text 5',
      'Text 4',
      'Text 3',
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Alle 5 Notizen zeigen' }));
    expect(screen.getAllByText(/^Text \d$/)).toHaveLength(5);
  });

  it('Notiz speichern: leert das Feld', async () => {
    const onAdd = renderNotes(0);
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    const save = screen.getByRole('button', { name: 'Notiz speichern' });
    expect(save).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Neue Notiz'), { target: { value: 'Hallo' } });
    fireEvent.click(save);
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ name: 'Mia Beispiel' }), 'Hallo');
    await waitFor(() => expect(screen.getByLabelText('Neue Notiz')).toHaveValue(''));
  });

  it('Notiz speichern scheitert: Fehler lokal, Text bleibt', async () => {
    renderNotes(
      0,
      vi.fn(() => Promise.reject(new Error('x'))),
    );
    fireEvent.change(screen.getByLabelText('Neue Notiz'), { target: { value: 'Hallo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Notiz speichern' }));
    expect(await screen.findByText(/Speichern fehlgeschlagen/)).toBeInTheDocument();
    expect(screen.getByLabelText('Neue Notiz')).toHaveValue('Hallo');
  });

  it('offline: Notiz speichern ist gesperrt', () => {
    renderDetail(false);
    expect(screen.getByRole('button', { name: 'Notiz speichern' })).toBeDisabled();
  });
});
