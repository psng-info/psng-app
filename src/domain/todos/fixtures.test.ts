import { describe, expect, it } from 'vitest';
import { makePerson } from '@/domain/people';
import bpsaFixture from '../../../tests/fixtures/bpsa.json';
import fixture from '../../../tests/fixtures/todos.json';
import { belongsTo } from './belongs';
import { linkTargets } from './links';
import { goalPeriod, goalsOf } from './goals';
import { todosMood } from './mood';
import { parseTodos } from './parse';
import { TODAY } from './test-helpers';
import { TILES } from './tiles';
import { EMPTY_FILTERS, filterTodos, groupByDue } from './view';
import { nextTodoId } from './write';

// Demo-Team: Demo (DM, Rolle koordination) und Meta (MT).
const demo = makePerson({ name: 'Demo', kuerzel: 'DM', roles: ['kern', 'koordination'] });
const meta = makePerson({ name: 'Meta Beispiel', kuerzel: 'MT', roles: ['kern'] });
const t = parseTodos(fixture.todos, TODAY, { koordination: ['Demo'], people: [demo, meta] });

describe('Fixture todos.json (heute 26.11.2026)', () => {
  it('liest alle 43 To-dos', () => {
    expect(t).toHaveLength(43);
  });

  it('Kacheln', () => {
    const n = Object.fromEntries(TILES.map((x) => [x.key, t.filter(x.test).length]));
    expect(n).toEqual({ late: 2, week: 5, wait: 7, noowner: 1, a: 13 });
  });

  it('überfällig und bald fällig', () => {
    expect(t.filter((x) => x.late).map((x) => x.id)).toEqual(['T104', 'T105']);
    expect(t.filter((x) => x.week).map((x) => x.id)).toEqual([
      'T61',
      'T112',
      'T115',
      'T116',
      'T117',
    ]);
  });

  it('Ziele und Zeitraum', () => {
    const goals = goalsOf(t, TODAY);
    expect(goals.map((g) => [g.name, g.done, g.total, g.pct])).toEqual([
      ['e.V.', 0, 1, 0],
      ['Onboarding', 5, 12, 42],
      ['Lecture-Pipeline', 3, 6, 50],
    ]);
    expect(goalPeriod(t, TODAY)).toMatchObject({ daysLeft: 35 });
  });

  it('Gruppen nach Fälligkeit ohne Erledigte', () => {
    const shown = filterTodos(t, EMPTY_FILTERS, TODAY);
    expect(shown).toHaveLength(24);
    const b = groupByDue(shown, TODAY);
    expect(b.map((x) => [x.key, x.todos.length])).toEqual([
      ['Überfällig', 2],
      ['Diese Woche', 2],
      ['Später', 15],
      ['Ohne Deadline', 5],
    ]);
    // überfällig zuerst
    expect(b[0]?.todos.map((x) => x.id)).toEqual(['T104', 'T105']);
  });

  it('Owner-Fälle der Demo-Daten', () => {
    const by = (id: string) => t.find((x) => x.id === id)!;
    expect(by('T101').owners).toEqual(['Demo']); // Owner DM, aufgelöst
    expect(by('T116').owners).toEqual(['Demo', 'Meta Beispiel']);
    expect(belongsTo(by('T116'), demo, ['Demo'])).toBe(true);
    expect(belongsTo(by('T116'), meta, ['Demo'])).toBe(true);
    expect(belongsTo(by('T104'), demo, ['Demo'])).toBe(false); // Owner MT, obwohl Modus selbst
    expect(belongsTo(by('T104'), meta, ['Demo'])).toBe(true);
    expect(belongsTo(by('T108'), meta, ['Demo'])).toBe(true); // Owner MT schlägt Delegiert an Stela
    expect(by('T112').owners).toEqual(['Demo']); // leer, Modus selbst: Koordination
    expect(by('T111').owners).toEqual([]); // delegieren ohne Delegiert an
    expect(by('T111').isDone).toBe(false);
  });

  it('Mood und nächste ID', () => {
    expect(todosMood(t, TODAY).score).toBe(62);
    expect(nextTodoId(fixture.todos)).toBe('T118');
  });
});

describe('Fixture bpsa.json (heute 26.11.2026)', () => {
  const b = parseTodos(bpsaFixture.bpsa, TODAY, { source: 'bpsa' });
  const all = [...t, ...b];

  it('liest 6 BPSA-To-dos mit IDs B01 ff.', () => {
    expect(b.map((x) => x.id)).toEqual(['B01', 'B02', 'B03', 'B04', 'B05', 'B06']);
    expect(b.every((x) => x.source === 'bpsa')).toBe(true);
  });

  it('Verknüpfungen: eine gefundene T-ID, eine fehlende, Rückrichtung', () => {
    const targets = linkTargets(all);
    expect(targets.get('B01')?.[0]).toEqual({
      id: 'T52',
      found: true,
      title: 'Beispiel-To-do T52 (Partnerships)',
      status: 'läuft',
    });
    expect(targets.get('B01')?.map((x) => x.id)).toEqual(['T52', 'B03']); // B03 verweist zurück
    expect(targets.get('B02')?.map((x) => x.id)).toEqual(['T999', 'T116']);
    expect(targets.get('T52')?.map((x) => x.id)).toEqual(['B01']);
    expect(targets.get('T61')?.map((x) => x.id)).toEqual(['B03']);
  });

  it('Kontext-Werte und Owner des Demo-Nutzers', () => {
    expect(new Set(b.map((x) => x.context))).toEqual(new Set(['Beide', 'BPSA', 'PSNG']));
    const demo = makePerson({ name: 'Demo', kuerzel: 'DM' });
    expect(b.filter((x) => belongsTo(x, demo)).map((x) => x.id)).toEqual(['B01', 'B02', 'B03']);
  });
});
