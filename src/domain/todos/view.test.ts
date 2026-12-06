import { describe, expect, it } from 'vitest';
import { makePerson } from '@/domain/people';
import { tilesFor, TILES } from './tiles';
import { TODAY, todos } from './test-helpers';
import {
  EMPTY_FILTERS,
  filterTodos,
  groupByDue,
  personOptions,
  sinceOk,
  sortTodos,
  type TodoFilters,
} from './view';

const f = (over: Partial<TodoFilters>): TodoFilters => ({ ...EMPTY_FILTERS, ...over });

describe('sortTodos', () => {
  it('offen vor erledigt, überfällig, Prio, Deadline (ohne zuletzt), ID numerisch', () => {
    const t = todos([
      { ID: 'T10', Prio: 'B' },
      { ID: 'T02', Prio: 'B' },
      { ID: 'T03', Prio: 'A', Deadline: '10.12.2026' },
      { ID: 'T04', Prio: 'A', Deadline: '01.12.2026' },
      { ID: 'T05', Prio: 'C', Deadline: '01.11.2026' },
      { ID: 'T06', Prio: 'A', Status: 'erledigt' },
    ]);
    expect([...t].sort(sortTodos).map((x) => x.id)).toEqual([
      'T05', // überfällig zuerst
      'T04',
      'T03',
      'T02',
      'T10',
      'T06',
    ]);
  });
});

describe('sortTodos mit dreistelligen IDs', () => {
  it('T52 vor T107, nicht alphabetisch (bewusste Abweichung von der Referenz)', () => {
    const t = todos([{ ID: 'T107' }, { ID: 'T52' }, { ID: 'T9' }, { ID: 'T115' }]);
    expect([...t].sort(sortTodos).map((x) => x.id)).toEqual(['T9', 'T52', 'T107', 'T115']);
  });
});

describe('Kacheln', () => {
  const t = todos([
    { Deadline: '20.11.2026', Prio: 'A', 'Delegiert an': 'Meta' }, // T01 überfällig, A
    { Deadline: '30.11.2026', Modus: 'selbst', 'Delegiert an': 'Meta' }, // T02 Woche
    { Status: 'wartet', 'Delegiert an': 'Meta' }, // T03 wartet
    { 'Wartet auf': 'Eric', Status: 'erledigt' }, // T04 erledigt, ohne Owner
    { Status: 'geparkt', Prio: 'A', Modus: 'selbst' }, // T05 geparkt zählt nicht
    { Modus: 'delegieren' }, // T06 ohne Owner
    { Modus: 'delegieren', 'Wartet auf': 'Eric' }, // T07 wartet, ohne Owner
  ]);
  const ids = (key: string) =>
    t.filter((x) => TILES.find((k) => k.key === key)?.test(x)).map((x) => x.id);

  it('Reihenfolge und Zählung (nur offene, Erledigte haben keine Kachel)', () => {
    expect(TILES.map((x) => x.key)).toEqual(['late', 'week', 'wait', 'noowner', 'a']);
    expect(TILES.map((x) => x.label)).toEqual([
      'Überfällig',
      'Diese Woche',
      'Wartet',
      'Ohne Owner',
      'Prio A',
    ]);
    expect(ids('late')).toEqual(['T01']);
    expect(ids('week')).toEqual(['T02']);
    expect(ids('wait')).toEqual(['T03', 'T07']);
    expect(ids('noowner')).toEqual(['T06', 'T07']);
    expect(ids('a')).toEqual(['T01']);
  });

  it('Hook: mit conflict kommt „Widerspruch HR“ am Ende dazu', () => {
    const tiles = tilesFor((x) => (x.id === 'T01' ? { label: 'HR: Anna abgesagt' } : null));
    expect(tiles.map((x) => x.key)).toEqual(['late', 'week', 'wait', 'noowner', 'a', 'hr']);
    expect(t.filter(tiles[5]!.test).map((x) => x.id)).toEqual(['T01']);
  });
});

describe('filterTodos', () => {
  const t = todos([
    {
      'To-do': 'Raum buchen',
      Bereich: 'Lectures',
      'Delegiert an': 'Polina',
      Erfasst: '01.11.2026',
    },
    { 'To-do': 'Üben', Bereich: 'Team', Status: 'erledigt', Erledigt: '20.11.2026' },
    { 'To-do': 'Alt', Bereich: 'Team', Erfasst: '01.10.2026' },
    { 'To-do': 'Heute', Bereich: 'Team', Geändert: '26.11.2026' },
  ]);
  const ids = (x: ReturnType<typeof filterTodos>) => x.map((y) => y.id);

  it('Erledigte standardmäßig ausgeblendet', () => {
    expect(ids(filterTodos(t, f({}), TODAY))).toEqual(['T01', 'T03', 'T04']);
    expect(ids(filterTodos(t, f({ showDone: true }), TODAY))).toHaveLength(4);
  });
  it('Suche über alle Spalten, ohne Akzente und Groß/klein', () => {
    expect(ids(filterTodos(t, f({ q: 'uben', showDone: true }), TODAY))).toEqual(['T02']);
    expect(ids(filterTodos(t, f({ q: 'polina' }), TODAY))).toEqual(['T01']);
    // Mehrere Wörter: alle müssen vorkommen, Reihenfolge egal.
    expect(ids(filterTodos(t, f({ q: 'polina xyzunbekannt' }), TODAY))).toEqual([]);
  });
  it('Person (über belongsTo) und Bereich', () => {
    const polina = makePerson({ name: 'Polina Test', kuerzel: 'PT' });
    const ben = makePerson({ name: 'Ben Muster', kuerzel: 'BM', roles: ['koordination'] });
    const people = [polina, ben];
    const o = { people, koordinationHolders: ['Ben'] };
    expect(ids(filterTodos(t, f({ person: 'Polina Test' }), TODAY, o))).toEqual(['T01']);
    // Ben ist Koordination, aber in den Beispielzeilen ist kein Modus gesetzt
    expect(ids(filterTodos(t, f({ person: 'Ben Muster' }), TODAY, o))).toEqual([]);
    // unbekannte Person: nichts
    expect(ids(filterTodos(t, f({ person: 'Nobody' }), TODAY, o))).toEqual([]);
    expect(ids(filterTodos(t, f({ area: 'Lectures' }), TODAY))).toEqual(['T01']);
  });
  it('Bearbeitet: heute, 7 Tage, alt; zeigt auch Erledigte', () => {
    expect(ids(filterTodos(t, f({ since: '0' }), TODAY))).toEqual(['T04']);
    expect(ids(filterTodos(t, f({ since: '7' }), TODAY))).toEqual(['T02', 'T04']);
    expect(ids(filterTodos(t, f({ since: 'old' }), TODAY))).toEqual(['T01', 'T03']);
  });
  it('Kachel zeigt nur offene, auch mit „Erledigte anzeigen“', () => {
    expect(ids(filterTodos(t, f({ tile: 'noowner' }), TODAY))).toEqual(['T03', 'T04']);
    expect(ids(filterTodos(t, f({ tile: 'noowner', showDone: true }), TODAY))).toEqual([
      'T03',
      'T04',
    ]);
  });
  it('keepIds bleiben trotz Erledigt-Filter und Kachel sichtbar', () => {
    const kept = filterTodos(t, f({ tile: 'late' }), TODAY, { keepIds: new Set(['T02']) });
    expect(ids(kept)).toEqual(['T02']);
  });
  it('sinceOk ohne Datum: nur „alt“', () => {
    const [x] = todos([{}]);
    expect(sinceOk(x!, '7', TODAY)).toBe(false);
    expect(sinceOk(x!, 'old', TODAY)).toBe(true);
    expect(sinceOk(x!, '', TODAY)).toBe(true);
  });
});

describe('Optionen und Gruppen', () => {
  const polina = makePerson({ name: 'Polina Test', kuerzel: 'PT' });
  const meta = makePerson({ name: 'Meta Test', kuerzel: 'MT' });
  const ben = makePerson({ name: 'Ben Muster', kuerzel: 'BM', roles: ['koordination'] });
  const t = todos([
    { 'Delegiert an': 'Polina, Meta' },
    { Modus: 'selbst', Prio: 'A' }, // Koordination (Übergangsregel)
    { Owner: 'MT' },
    { Owner: 'MT, PT', Status: 'erledigt' },
  ]);

  it('personOptions: Team-Mitglieder mit Zahl offener To-dos über belongsTo, meiste zuerst, ohne Nullen', () => {
    const rows = [{ ...t[0]!, owner: '' }, t[1]!, { ...t[2]!, owner: 'MT' }, t[3]!];
    expect(
      personOptions(rows, [polina, meta, ben], ['Ben']).map((o) => [o.value, o.count]),
    ).toEqual([
      ['Meta Test', 2],
      ['Ben Muster', 1],
      ['Polina Test', 1],
    ]);
    expect(personOptions([], [polina])).toEqual([]);
  });

  it('groupByDue: Überfällig, Diese Woche, Später, Ohne Deadline; leere fehlen; Sortierung sortTodos', () => {
    const d = todos([
      { Deadline: '01.12.2026', Prio: 'B' }, // T01 später
      { Deadline: '29.11.2026' }, // T02 Sonntag: diese Woche
      { Deadline: '25.11.2026' }, // T03 überfällig
      { Deadline: '26.11.2026', Prio: 'A' }, // T04 heute: diese Woche
      { Prio: 'C' }, // T05 ohne Deadline
      { Deadline: '30.11.2026', Prio: 'A' }, // T06 später (Montag)
    ]);
    const b = groupByDue(d, TODAY);
    expect(b.map((x) => [x.label, x.todos.map((y) => y.id)])).toEqual([
      ['Überfällig', ['T03']],
      ['Diese Woche', ['T04', 'T02']],
      ['Später', ['T06', 'T01']],
      ['Ohne Deadline', ['T05']],
    ]);
    expect(groupByDue([d[2]!], TODAY).map((x) => x.key)).toEqual(['Überfällig']);
    expect(groupByDue([], TODAY)).toEqual([]);
  });
});
