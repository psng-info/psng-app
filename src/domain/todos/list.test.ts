import { describe, expect, it } from 'vitest';
import { makePerson } from '@/domain/people';
import { buildList, scopeCounts, tileCounts, type ListInput } from './list';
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
      ['Ohne Deadline', [['T3', 'B1']]],
    ]);
    // 3 PSNG-Zeilen plus das verknüpfte BPSA-To-do als Kind.
    expect(r.base).toHaveLength(4);
    expect(r.shown).toBe(4);
  });
  it('Zahl am Umschalter = sichtbare Zeilen, auch mit unverknüpftem BPSA-To-do', () => {
    const extra = make(
      [{ ID: 'B2', Status: 'läuft', Owner: 'XY', Deadline: '27.11.2026' }],
      'bpsa',
    );
    const withExtra = { psng, bpsa: [...bpsa, ...extra] };
    const r = buildList(input({ scope: 'alle', ...withExtra }), TODAY);
    const counts = scopeCounts({ ...withExtra, person: anna, koordinationHolders: [] }, TODAY);
    expect(r.shown).toBe(counts.alle);
    expect(r.shown).toBe(5);
    const week = r.groups.find((g) => g.group === 'Diese Woche');
    expect(week?.items.map((i) => i.todo.id).sort()).toEqual(['B2', 'T2']);
    // Ohne Rolle bpsa (keine BPSA-Zeilen) zeigt und zählt Alle nur PSNG.
    const none = buildList(input({ scope: 'alle', bpsa: [] }), TODAY);
    expect(none.shown).toBe(
      scopeCounts({ psng, bpsa: [], person: anna, koordinationHolders: [] }, TODAY).alle,
    );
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

describe('scopeCounts: Meine ist nie größer als Alle', () => {
  const base = { psng, bpsa, person: anna, koordinationHolders: [] };

  it('zählt in beiden dieselben Status, ohne geparkt und erledigt', () => {
    const c = scopeCounts(base, TODAY);
    // PSNG: T1, T2, T3 aktiv (T4 erledigt, T5 geparkt), dazu B1 (BPSA, Rolle bpsa).
    expect(c.alle).toBe(4);
    expect(c.meine).toBe(3);
    expect(c.meine).toBeLessThanOrEqual(c.alle);
  });

  it('Status wartet zählt in beiden', () => {
    const rows = make([
      { ID: 'T1', Status: 'wartet', Owner: 'AB' },
      { ID: 'T2', Status: 'wartet', Owner: 'BM' },
    ]);
    expect(scopeCounts({ ...base, psng: rows, bpsa: [] }, TODAY)).toEqual({ meine: 1, alle: 2 });
  });

  it('BPSA-Zeilen zählen in Alle mit, wenn Meine sie zählt (sonst wäre Meine größer)', () => {
    const many = make(
      Array.from({ length: 5 }, (_, i) => ({ ID: `B${i + 1}`, Status: 'offen', Owner: 'AB' })),
      'bpsa',
    );
    const c = scopeCounts({ ...base, psng: [], bpsa: many }, TODAY);
    expect(c).toEqual({ meine: 5, alle: 5 });
    // Ohne BPSA-Zeilen (keine Rolle) zählt keine Seite sie.
    expect(scopeCounts({ ...base, psng, bpsa: [] }, TODAY)).toEqual({ meine: 2, alle: 3 });
  });
});
