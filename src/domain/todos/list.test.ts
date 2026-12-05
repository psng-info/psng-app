import { describe, expect, it } from 'vitest';
import { makePerson } from '@/domain/people';
import { buildList, tileCounts, type ListInput } from './list';
import { parseTodos } from './parse';
import { TODAY, TODO_HEADER } from './test-helpers';
import { TILES } from './tiles';
import type { Todo, TodoSource } from './types';
import { EMPTY_FILTERS } from './view';

const HEADER = [...TODO_HEADER, 'Owner', 'Kontext', 'Verknüpft'];
function make(rows: Record<string, string>[], source: TodoSource = 'psng'): Todo[] {
  return parseTodos([HEADER, ...rows.map((r) => HEADER.map((h) => r[h] ?? ''))], TODAY, {
    source,
  });
}

const anna = makePerson({ name: 'Anna Beispiel', kuerzel: 'AB', roles: ['kern', 'bpsa'] });
const ben = makePerson({ name: 'Ben Muster', kuerzel: 'BM', roles: ['kern'] });

const psng = make([
  { ID: 'T1', Status: 'offen', Owner: 'AB', Deadline: '20.11.2026', Prio: 'A' },
  { ID: 'T2', Status: 'läuft', Owner: 'BM', Deadline: '27.11.2026' },
  { ID: 'T3', Status: 'offen', Owner: 'AB' },
  { ID: 'T4', Status: 'erledigt', Owner: 'AB', Erledigt: '25.11.2026' },
  { ID: 'T5', Status: 'geparkt', Owner: 'AB' },
]);
const bpsa = make([{ ID: 'B1', Status: 'offen', Owner: 'AB', Verknüpft: 'T3' }], 'bpsa');

function input(over: Partial<ListInput> = {}): ListInput {
  return {
    scope: 'meine',
    psng,
    bpsa,
    person: anna,
    people: [anna, ben],
    koordinationHolders: [],
    filters: EMPTY_FILTERS,
    includeParked: false,
    tiles: TILES,
    keepIds: new Set(),
    ...over,
  };
}

const ids = (r: ReturnType<typeof buildList>) =>
  r.groups.map((g) => [g.group, g.items.map((i) => [i.todo.id, ...i.children.map((c) => c.id)])]);

describe('buildList: Meine', () => {
  it('eigene offene To-dos nach Fälligkeit, BPSA als Kind unter der PSNG-Zeile', () => {
    const r = buildList(input(), TODAY);
    expect(ids(r)).toEqual([
      ['Überfällig', [['T1']]],
      ['Ohne Deadline', [['T3', 'B1']]],
    ]);
    expect(r.shown).toBe(3);
    expect(r.base.map((t) => t.id).sort()).toEqual(['B1', 'T1', 'T3']);
  });
  it('Schnellfilter wirkt auf die Anzeige, nicht auf die Basis', () => {
    const r = buildList(input({ filters: { ...EMPTY_FILTERS, tile: 'late' } }), TODAY);
    expect(ids(r)).toEqual([['Überfällig', [['T1']]]]);
    expect(r.base).toHaveLength(3);
    expect(tileCounts(r.base, TILES)).toMatchObject({ late: 1, a: 1 });
  });
  it('auch geparkt', () => {
    const r = buildList(input({ includeParked: true }), TODAY);
    expect(r.groups.map((g) => g.group)).toContain('Geparkt');
  });
  it('keepIds: gerade Abgehaktes bleibt in Erledigt sichtbar', () => {
    const r = buildList(input({ keepIds: new Set(['T4']) }), TODAY);
    expect(ids(r).at(-1)).toEqual(['Erledigt', [['T4']]]);
  });
  it('ohne BPSA-Daten keine BPSA-Zeilen', () => {
    const r = buildList(input({ bpsa: [] }), TODAY);
    expect(r.shown).toBe(2);
  });
});

describe('buildList: Alle', () => {
  it('alle PSNG-To-dos ohne Erledigte, gruppiert nach Fälligkeit', () => {
    const r = buildList(input({ scope: 'alle' }), TODAY);
    expect(ids(r)).toEqual([
      ['Überfällig', [['T1']]],
      ['Diese Woche', [['T2']]],
      ['Ohne Deadline', [['T3']]],
    ]);
    expect(r.base).toHaveLength(3);
  });
  it('Erledigte zeigen', () => {
    const r = buildList(
      input({ scope: 'alle', filters: { ...EMPTY_FILTERS, showDone: true } }),
      TODAY,
    );
    expect(r.groups.map((g) => g.group)).toEqual([
      'Überfällig',
      'Diese Woche',
      'Ohne Deadline',
      'Geparkt',
      'Erledigt',
    ]);
  });
  it('Person über belongsTo', () => {
    const r = buildList(
      input({ scope: 'alle', filters: { ...EMPTY_FILTERS, person: 'Ben Muster' } }),
      TODAY,
    );
    expect(ids(r)).toEqual([['Diese Woche', [['T2']]]]);
  });
});
