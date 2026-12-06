import { render, screen } from '@testing-library/react';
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
      inSheet={false}
      onClose={() => undefined}
    />,
  );
}

afterEach(() => vi.restoreAllMocks());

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
});
