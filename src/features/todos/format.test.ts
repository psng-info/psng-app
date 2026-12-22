import { describe, expect, it } from 'vitest';
import { makePerson } from '@/domain/people';
import { parseTodos } from '@/domain/todos';
import { TODAY, TODO_HEADER } from '@/domain/todos/test-helpers';
import { dueShort, hasNoOwner, ownerLabel, ownerPeople, ownerTitle } from './format';
import { todoName } from './useTodoUndo';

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

  it('unbekannte Kürzel bleiben, ohne Owner heißt es „Ohne Owner“', () => {
    expect(ownerLabel(todo({ ID: 'T1', Status: 'offen', Owner: 'XY' }), team)).toBe('XY');
    const none = todo({ ID: 'T2', Status: 'offen' });
    expect(ownerLabel(none, team)).toBe('Ohne Owner');
    expect(hasNoOwner(none)).toBe(true);
  });
});

describe('Texte ohne Kürzel', () => {
  it('Überfälliges in Worten', () => {
    const due = (Deadline: string) =>
      dueShort(todo({ ID: 'T1', Status: 'offen', Deadline }), TODAY);
    expect(due('20.11.2026')).toEqual({ text: 'seit 6 Tagen fällig', late: true });
    expect(due('25.11.2026')).toEqual({ text: 'seit gestern fällig', late: true });
    expect(due('26.11.2026').text).toBe('heute');
  });

  it('Meldungen nennen den Titel, lange gekürzt, ohne Titel die ID', () => {
    expect(todoName('T1', 'Flyer drucken')).toBe('„Flyer drucken“');
    expect(todoName('T1', undefined)).toBe('T1');
    const long = todoName('T1', 'x'.repeat(60));
    expect(long).toHaveLength(42);
    expect(long.endsWith('…“')).toBe(true);
  });
});
