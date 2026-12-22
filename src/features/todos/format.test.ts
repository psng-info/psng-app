import { describe, expect, it } from 'vitest';
import { makePerson } from '@/domain/people';
import { parseTodos } from '@/domain/todos';
import { TODAY, TODO_HEADER } from '@/domain/todos/test-helpers';
import { hasNoOwner, linksByOrg, ownerLabel, ownerPeople, ownerTitle } from './format';

const HEADER = [...TODO_HEADER, 'Owner'];
const todo = (row: Record<string, string>) =>
  parseTodos([HEADER, HEADER.map((h) => row[h] ?? '')], TODAY, { source: 'psng' })[0]!;
const team = [makePerson({ name: 'Anna Beispiel', kuerzel: 'AB', roles: ['kern'] })];

describe('Owner-Anzeige', () => {
  it('löst Kürzel über das Team in Vornamen auf, Kürzel bleibt als Titel', () => {
    const t = todo({ ID: 'T1', Status: 'offen', Owner: 'AB' });
    expect(ownerLabel(t, team)).toBe('Anna');
    expect(ownerTitle(t)).toBe('Kürzel: AB');
  });

  it('ohne Spalte Owner: voller Name aus „Delegiert an“ und Person für das Foto', () => {
    const t = todo({ ID: 'T3', Status: 'offen', 'Delegiert an': 'Anna' });
    expect(ownerLabel(t, team)).toBe('Anna');
    expect(ownerPeople(t, team).map((p) => p.name)).toEqual(['Anna Beispiel']);
  });

  it('Verknüpfungen nach Organisation', () => {
    expect(linksByOrg(['B12', 'T52', 'B3'])).toEqual([
      { org: 'psng', ids: ['T52'] },
      { org: 'bpsa', ids: ['B12', 'B3'] },
    ]);
    expect(linksByOrg([])).toEqual([]);
  });

  it('unbekannte Kürzel bleiben, ohne Owner heißt es „Ohne Owner“', () => {
    expect(ownerLabel(todo({ ID: 'T1', Status: 'offen', Owner: 'XY' }), team)).toBe('XY');
    const none = todo({ ID: 'T2', Status: 'offen' });
    expect(ownerLabel(none, team)).toBe('Ohne Owner');
    expect(hasNoOwner(none)).toBe(true);
  });
});
