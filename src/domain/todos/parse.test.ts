import { describe, expect, it } from 'vitest';
import { makePerson } from '@/domain/people';
import { ownersOf, parseTodos, splitPeople } from './parse';
import { TODAY, TODO_HEADER, todoValues, todos } from './test-helpers';

describe('splitPeople', () => {
  it('trennt an Komma und „und“, entfernt Klammern, Dubletten bleiben (ownersOf entfernt sie)', () => {
    expect(splitPeople('Meta (extern), Ivana und Polina')).toEqual(['Meta', 'Ivana', 'Polina']);
  });
});

describe('ownersOf (Anzeige)', () => {
  const base = { owner: '', delegatedTo: '', mode: '', source: 'psng' as const };
  const ben = makePerson({ name: 'Ben Muster', kuerzel: 'BM' });

  it('Owner-Kürzel zuerst, ohne Team als Kürzel, mit Team als Name', () => {
    expect(ownersOf({ ...base, owner: 'BM, XY', delegatedTo: 'Meta' })).toEqual(['BM', 'XY']);
    expect(ownersOf({ ...base, owner: 'bm XY' }, [], [ben])).toEqual(['Ben Muster', 'XY']);
    expect(ownersOf({ ...base, owner: 'BM, bm' }, [], [ben])).toEqual(['Ben Muster']);
  });
  it('ohne Owner: Delegiert an', () => {
    expect(
      ownersOf({ ...base, delegatedTo: 'Meta, Meta (extern)', mode: 'selbst' }, ['Ben']),
    ).toEqual(['Meta']);
  });
  it('ohne Owner und Delegierte: bei PSNG-Modus selbst, koordinieren, entscheiden die Koordination', () => {
    for (const mode of ['selbst', 'koordinieren', 'entscheiden']) {
      expect(ownersOf({ ...base, mode }, ['Ben', 'Cem'])).toEqual(['Ben', 'Cem']);
    }
  });
  it('sonst leer: Modus delegieren oder ohne Modus, BPSA, keine Koordination eingetragen', () => {
    expect(ownersOf({ ...base, mode: 'delegieren' }, ['Ben'])).toEqual([]);
    expect(ownersOf(base, ['Ben'])).toEqual([]);
    expect(ownersOf({ ...base, mode: 'selbst', source: 'bpsa' }, ['Ben'])).toEqual([]);
    expect(ownersOf({ ...base, mode: 'selbst' }, [])).toEqual([]);
  });
  it('„Wartet auf“ ist kein Owner', () => {
    const t = todos([{ 'Wartet auf': 'Stela', Modus: 'delegieren' }])[0]!;
    expect(t.waiting).toBe(true);
    expect(t.owners).toEqual([]);
  });
});

describe('parseTodos', () => {
  it('lässt Zeilen ohne ID und Text weg, Status leer = offen', () => {
    const t = parseTodos(todoValues([{ ID: 'T01', 'To-do': 'a' }, { Notiz: 'nur Notiz' }]), TODAY);
    expect(t).toHaveLength(1);
    expect(t[0]?.status).toBe('offen');
    expect(t[0]?.row).toBe(2);
  });

  it('isDone: erledigt, verworfen, geparkt', () => {
    const t = todos([
      { Status: 'erledigt' },
      { Status: 'verworfen' },
      { Status: 'geparkt' },
      { Status: 'läuft' },
    ]);
    expect(t.map((x) => x.isDone)).toEqual([true, true, true, false]);
  });

  it('late: offen und Deadline vorbei, week: heute bis 7 Tage', () => {
    const t = todos([
      { Deadline: '25.11.2026' },
      { Deadline: '26.11.2026' },
      { Deadline: '03.12.2026' },
      { Deadline: '04.12.2026' },
      { Deadline: '01.01.2026', Status: 'erledigt' },
      {},
    ]);
    expect(t.map((x) => [x.late, x.week])).toEqual([
      [true, false],
      [false, true],
      [false, true],
      [false, false],
      [false, false],
      [false, false],
    ]);
    expect(t[0]?.dd).toBe(-1);
    expect(t[5]?.dd).toBeNull();
  });

  it('waiting: Status wartet oder Wartet auf gesetzt, nur wenn offen', () => {
    const t = todos([
      { Status: 'wartet' },
      { 'Wartet auf': 'Eric' },
      { Status: 'erledigt', 'Wartet auf': 'Eric' },
      {},
    ]);
    expect(t.map((x) => x.waiting)).toEqual([true, true, false, false]);
  });

  it('touched: spätestes von Geändert, Erledigt, Erfasst', () => {
    const t = todos([
      { Erfasst: '01.11.2026', Erledigt: '20.11.2026', Geändert: '10.11.2026' },
      { Erfasst: '01.11.2026' },
      {},
    ]);
    expect(t[0]?.touched).toEqual(new Date(2026, 10, 20));
    expect(t[1]?.touched).toEqual(new Date(2026, 10, 1));
    expect(t[2]?.touched).toBeNull();
  });
});

describe('Koordination als Rolle', () => {
  it('parseTodos reicht die Rolleninhaber durch (nur bei Modus selbst, koordinieren, entscheiden)', () => {
    const t = parseTodos(
      todoValues([
        { ID: 'T01', Modus: 'selbst' },
        { ID: 'T02', Modus: 'selbst', 'Delegiert an': 'Meta' },
        { ID: 'T03', Modus: 'delegieren' },
      ]),
      TODAY,
      { koordination: ['Ben'] },
    );
    expect(t.map((x) => x.owners)).toEqual([['Ben'], ['Meta'], []]);
  });
  it('parseTodos löst Owner-Kürzel über das Team zu Namen auf', () => {
    const t = parseTodos(
      [
        [...TODO_HEADER, 'Owner'],
        ['T01', 'Eins', ...Array<string>(TODO_HEADER.length - 2).fill(''), 'BM'],
      ],
      TODAY,
      { people: [makePerson({ name: 'Ben Muster', kuerzel: 'BM' })] },
    );
    expect(t[0]?.owners).toEqual(['Ben Muster']);
  });
});

describe('optionale Spalten Owner, Kontext, Verknüpft', () => {
  it('PSNG-Sheet ohne die Spalten: leer, source psng', () => {
    const t = todos([{}])[0]!;
    expect(t).toMatchObject({ source: 'psng', owner: '', context: '', linked: [] });
  });
  it('PSNG-Sheet mit den Spalten: werden gelesen', () => {
    const t = parseTodos(
      [
        [...TODO_HEADER, 'Owner', 'Kontext', 'Verknüpft'],
        [
          'T01',
          'Eins',
          ...Array<string>(TODO_HEADER.length - 2).fill(''),
          'AB CD',
          'Beide',
          'b01, B02',
        ],
      ],
      TODAY,
    )[0]!;
    expect(t).toMatchObject({
      source: 'psng',
      owner: 'AB CD',
      context: 'Beide',
      linked: ['B01', 'B02'],
      owners: ['AB', 'CD'],
    });
  });
  it('liest die Spalten über den Kopfzeilen-Namen, auch in anderer Reihenfolge', () => {
    const t = parseTodos(
      [
        ['Verknüpft', 'ID', 'Kontext', 'To-do', 'Owner'],
        ['t52, B07 ; T61', 'B01', 'Beide', 'Etwas', 'AB, CD'],
      ],
      TODAY,
      { source: 'bpsa' },
    )[0]!;
    expect(t).toMatchObject({
      source: 'bpsa',
      context: 'Beide',
      owner: 'AB, CD',
      linked: ['T52', 'B07', 'T61'],
      owners: ['AB', 'CD'],
    });
  });
  it('gekürzte Zeilen (API schneidet leere Endzellen ab): Felder leer', () => {
    const t = parseTodos(
      [
        [...TODO_HEADER, 'Owner', 'Kontext', 'Verknüpft'],
        ['B01', 'Kurz'],
      ],
      TODAY,
      { source: 'bpsa' },
    )[0]!;
    expect(t).toMatchObject({ owner: '', context: '', linked: [], status: 'offen' });
    expect(t.owners).toEqual([]);
  });
});
