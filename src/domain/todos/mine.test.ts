import { describe, expect, it } from 'vitest';
import { makePerson } from '@/domain/people';
import { mineGroupOf, mineTodos, mineCount } from './mine';
import { parseTodos } from './parse';
import { TODAY, TODO_HEADER } from './test-helpers';
import type { Todo, TodoSource } from './types';

// TODAY = Donnerstag 26.11.2026, Sonntag der Woche = 29.11.2026.
const HEADER = [...TODO_HEADER, 'Owner', 'Kontext', 'Verknüpft'];
function make(rows: Record<string, string>[], source: TodoSource): Todo[] {
  const values = [HEADER, ...rows.map((r) => HEADER.map((h) => r[h] ?? ''))];
  return parseTodos(values, TODAY, { source });
}
const psng = (rows: Record<string, string>[]) => make(rows, 'psng');
const bpsa = (rows: Record<string, string>[]) => make(rows, 'bpsa');

const anna = makePerson({ name: 'Anna Beispiel', kuerzel: 'AB', roles: ['kern', 'bpsa'] });
const ids = (r: ReturnType<typeof mineTodos>) =>
  r.map((g) => [g.group, g.items.map((i) => i.todo.id)] as const);
const opts = { person: anna, includeBpsa: true };

describe('mineTodos: Auswahl', () => {
  it('nimmt Delegiert an (Vorname) und Owner-Kürzel, nichts anderes', () => {
    const all = [
      ...psng([
        { ID: 'T1', Status: 'offen', 'Delegiert an': 'Anna, Ben' },
        { ID: 'T2', Status: 'offen', 'Delegiert an': 'Ben' },
      ]),
      ...bpsa([
        { ID: 'B1', Status: 'läuft', Owner: 'AB' },
        { ID: 'B2', Status: 'läuft', Owner: 'XY' },
      ]),
    ];
    expect(ids(mineTodos(all, TODAY, opts))).toEqual([['Ohne Deadline', ['B1', 'T1']]]);
  });

  it('BPSA nur mit includeBpsa, PSNG immer', () => {
    const all = [
      ...psng([{ ID: 'T1', Status: 'offen', 'Delegiert an': 'Anna' }]),
      ...bpsa([{ ID: 'B1', Status: 'offen', Owner: 'AB' }]),
    ];
    expect(ids(mineTodos(all, TODAY, { ...opts, includeBpsa: false }))).toEqual([
      ['Ohne Deadline', ['T1']],
    ]);
  });

  it('Statusfilter: Standard offen, leer, läuft und wartet, geparkt nur auf Wunsch', () => {
    const all = psng(
      ['offen', '', 'läuft', 'geparkt', 'wartet', 'erledigt', 'verworfen'].map((s, i) => ({
        ID: `T${i + 1}`,
        Status: s,
        'Delegiert an': 'Anna',
      })),
    );
    const flat = (p: boolean) =>
      mineTodos(all, TODAY, { ...opts, includeParked: p })
        .flatMap((g) => g.items.map((i) => i.todo.id))
        .sort();
    expect(flat(false)).toEqual(['T1', 'T2', 'T3', 'T5']);
    expect(flat(true)).toEqual(['T1', 'T2', 'T3', 'T4', 'T5']);
  });

  it('keepIds: gerade Abgehaktes bleibt sichtbar, in der Gruppe Erledigt', () => {
    const all = psng([
      { ID: 'T1', Status: 'erledigt', 'Delegiert an': 'Anna' },
      { ID: 'T2', Status: 'erledigt', 'Delegiert an': 'Anna' },
      { ID: 'T3', Status: 'offen', 'Delegiert an': 'Anna' },
    ]);
    expect(ids(mineTodos(all, TODAY, { ...opts, keepIds: new Set(['T1']) }))).toEqual([
      ['Ohne Deadline', ['T3']],
      ['Erledigt', ['T1']],
    ]);
  });
});

describe('mineTodos: Gruppen', () => {
  const at = (d: string) => psng([{ ID: 'T1', Deadline: d }])[0]!;
  it('Grenzen: gestern, heute, Sonntag, Montag, ungültig, leer', () => {
    expect(mineGroupOf(at('25.11.2026'), TODAY)).toBe('Überfällig');
    expect(mineGroupOf(at('26.11.2026'), TODAY)).toBe('Diese Woche');
    expect(mineGroupOf(at('29.11.2026'), TODAY)).toBe('Diese Woche');
    expect(mineGroupOf(at('30.11.2026'), TODAY)).toBe('Später');
    expect(mineGroupOf(at('31.02.2026'), TODAY)).toBe('Ohne Deadline');
    expect(mineGroupOf(at('bald'), TODAY)).toBe('Ohne Deadline');
    expect(mineGroupOf(at(''), TODAY)).toBe('Ohne Deadline');
  });
  it('an einem Sonntag endet die Woche heute, am Montag in 6 Tagen', () => {
    const sunday = new Date(2026, 10, 29);
    expect(mineGroupOf(at('29.11.2026'), sunday)).toBe('Diese Woche');
    expect(mineGroupOf(at('30.11.2026'), sunday)).toBe('Später');
    const monday = new Date(2026, 10, 30);
    expect(mineGroupOf(at('06.12.2026'), monday)).toBe('Diese Woche');
    expect(mineGroupOf(at('07.12.2026'), monday)).toBe('Später');
  });
  it('Reihenfolge der Gruppen, leere fehlen', () => {
    const all = psng(
      [
        ['T1', ''],
        ['T2', '01.01.2027'],
        ['T3', '20.11.2026'],
        ['T4', '27.11.2026'],
      ].map(([ID, Deadline]) => ({ ID: ID!, Deadline: Deadline!, 'Delegiert an': 'Anna' })),
    );
    expect(ids(mineTodos(all, TODAY, opts)).map(([g]) => g)).toEqual([
      'Überfällig',
      'Diese Woche',
      'Später',
      'Ohne Deadline',
    ]);
    expect(mineTodos([], TODAY, opts)).toEqual([]);
  });
});

describe('mineTodos: Sortierung', () => {
  it('Prio A, B, C, ohne Prio zuletzt, dann Deadline, dann ID', () => {
    const all = psng(
      [
        ['T10', '', '27.11.2026'],
        ['T2', 'C', '27.11.2026'],
        ['T3', 'A', '28.11.2026'],
        ['T4', 'A', '27.11.2026'],
        ['T5', 'B', ''],
        ['T6', 'A', '27.11.2026'],
        ['T1', '', '27.11.2026'],
      ].map(([ID, Prio, Deadline]) => ({
        ID: ID!,
        Prio: Prio!,
        Deadline: Deadline!,
        'Delegiert an': 'Anna',
      })),
    );
    const week = mineTodos(all, TODAY, opts).find((g) => g.group === 'Diese Woche')!;
    expect(week.items.map((i) => i.todo.id)).toEqual(['T4', 'T6', 'T3', 'T2', 'T1', 'T10']);
    const none = mineTodos(all, TODAY, opts).find((g) => g.group === 'Ohne Deadline')!;
    expect(none.items.map((i) => i.todo.id)).toEqual(['T5']);
  });
});

describe('mineTodos: Verschachtelung', () => {
  const base = [
    ...psng([
      { ID: 'T1', Status: 'offen', Deadline: '27.11.2026', 'Delegiert an': 'Anna' },
      { ID: 'T2', Status: 'offen', Deadline: '27.11.2026', 'Delegiert an': 'Ben' },
    ]),
  ];

  it('BPSA-Zeile steht als Kind unter der verknüpften PSNG-Zeile, nicht zusätzlich separat', () => {
    const all = [
      ...base,
      ...bpsa([
        { ID: 'B1', Status: 'läuft', Owner: 'AB', Deadline: '10.01.2027', Verknüpft: 'T1' },
      ]),
    ];
    const res = mineTodos(all, TODAY, opts);
    expect(res).toHaveLength(1);
    expect(res[0]!.group).toBe('Diese Woche');
    expect(res[0]!.items.map((i) => [i.todo.id, i.children.map((c) => c.id)])).toEqual([
      ['T1', ['B1']],
    ]);
    expect(mineCount(res[0]!)).toBe(2);
  });

  it('Rückrichtung: Verweis nur an der PSNG-Zeile, die Verknüpfung gilt beidseitig', () => {
    const all = [
      ...psng([{ ID: 'T1', Status: 'offen', 'Delegiert an': 'Anna', Verknüpft: 'B1' }]),
      ...bpsa([{ ID: 'B1', Status: 'offen', Owner: 'AB' }]),
    ];
    const res = mineTodos(all, TODAY, opts);
    expect(
      res.flatMap((g) => g.items.map((i) => [i.todo.id, i.children.map((c) => c.id)])),
    ).toEqual([['T1', ['B1']]]);
  });

  it('PSNG-Zeile nicht in der Auswahl: BPSA-Zeile steht normal in ihrer Gruppe', () => {
    const all = [...base, ...bpsa([{ ID: 'B1', Status: 'offen', Owner: 'AB', Verknüpft: 'T2' }])];
    expect(ids(mineTodos(all, TODAY, opts))).toEqual([
      ['Diese Woche', ['T1']],
      ['Ohne Deadline', ['B1']],
    ]);
  });

  it('PSNG-Zeile geparkt und ausgeblendet: BPSA-Zeile steht normal, mit „auch geparkt“ darunter', () => {
    const all = [
      ...psng([{ ID: 'T1', Status: 'geparkt', 'Delegiert an': 'Anna' }]),
      ...bpsa([{ ID: 'B1', Status: 'offen', Owner: 'AB', Verknüpft: 'T1' }]),
    ];
    expect(ids(mineTodos(all, TODAY, opts))).toEqual([['Ohne Deadline', ['B1']]]);
    const res = mineTodos(all, TODAY, { ...opts, includeParked: true });
    expect(res[0]!.items.map((i) => [i.todo.id, i.children.map((c) => c.id)])).toEqual([
      ['T1', ['B1']],
    ]);
  });

  it('BPSA ohne Rolle: keine BPSA-Zeilen, auch nicht als Kind', () => {
    const all = [...base, ...bpsa([{ ID: 'B1', Status: 'offen', Owner: 'AB', Verknüpft: 'T1' }])];
    const res = mineTodos(all, TODAY, { ...opts, includeBpsa: false });
    expect(
      res.flatMap((g) => g.items.flatMap((i) => [i.todo.id, ...i.children.map((c) => c.id)])),
    ).toEqual(['T1']);
  });

  it('BPSA-Zeile in anderer Gruppe als die PSNG-Zeile bleibt trotzdem Kind', () => {
    const all = [
      ...base,
      ...bpsa([
        { ID: 'B1', Status: 'offen', Owner: 'AB', Deadline: '01.11.2026', Verknüpft: 'T1' },
      ]),
    ];
    const res = mineTodos(all, TODAY, opts);
    expect(res.map((g) => g.group)).toEqual(['Diese Woche']);
  });

  it('mehrere Eltern: nur unter dem ersten, Kinder sortiert', () => {
    const all = [
      ...psng([
        { ID: 'T1', Status: 'offen', Prio: 'B', 'Delegiert an': 'Anna' },
        { ID: 'T2', Status: 'offen', Prio: 'A', 'Delegiert an': 'Anna' },
      ]),
      ...bpsa([
        { ID: 'B2', Status: 'offen', Owner: 'AB', Verknüpft: 'T1, T2' },
        { ID: 'B1', Status: 'offen', Owner: 'AB', Prio: 'A', Verknüpft: 'T2' },
      ]),
    ];
    const items = mineTodos(all, TODAY, opts)[0]!.items;
    expect(items.map((i) => [i.todo.id, i.children.map((c) => c.id)])).toEqual([
      ['T2', ['B1', 'B2']],
      ['T1', []],
    ]);
  });
});
