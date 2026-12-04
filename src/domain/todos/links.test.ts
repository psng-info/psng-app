import { describe, expect, it } from 'vitest';
import { TODAY, TODO_HEADER } from './test-helpers';
import { linkMap, linkTargets, resolveLinks } from './links';
import { parseTodos } from './parse';

const HEADER = [...TODO_HEADER, 'Owner', 'Kontext', 'Verknüpft'];
const values = (rows: Record<string, string>[]) => [
  HEADER,
  ...rows.map((r) => HEADER.map((h) => r[h] ?? '')),
];
const psng = parseTodos(
  values([
    { ID: 'T52', 'To-do': 'PSNG-Zeile', Status: 'läuft' },
    { ID: 'T61', 'To-do': 'Noch eine', Status: 'offen' },
  ]),
  TODAY,
);
const bpsa = parseTodos(
  values([
    { ID: 'B01', 'To-do': 'BPSA eins', Verknüpft: 'T52, t61' },
    { ID: 'B02', 'To-do': 'BPSA zwei', Verknüpft: 'T52; T999 B02' },
  ]),
  TODAY,
  { source: 'bpsa' },
);

describe('linkMap', () => {
  const map = linkMap([...psng, ...bpsa]);
  it('baut beide Richtungen', () => {
    expect(map.get('B01')).toEqual(['T52', 'T61']);
    expect(map.get('T52')).toEqual(['B01', 'B02']);
    expect(map.get('T61')).toEqual(['B01']);
  });
  it('behält unbekannte IDs, ignoriert Selbstverweise und Doppelte', () => {
    expect(map.get('B02')).toEqual(['T52', 'T999']);
    expect(map.get('T999')).toEqual(['B02']);
  });
  it('ohne Verknüpfungen: leer', () => {
    expect(linkMap(psng).size).toBe(0);
  });
});

describe('resolveLinks / linkTargets', () => {
  const all = [...psng, ...bpsa];
  it('löst Titel und Status auf, sonst nicht gefunden', () => {
    expect(resolveLinks(['T52', 'T999'], all)).toEqual([
      { id: 'T52', found: true, title: 'PSNG-Zeile', status: 'läuft' },
      { id: 'T999', found: false },
    ]);
  });
  it('linkTargets löst alle Einträge der Map auf', () => {
    const t = linkTargets(all);
    expect(t.get('T52')?.map((x) => x.id)).toEqual(['B01', 'B02']);
    expect(t.get('B02')?.[1]).toEqual({ id: 'T999', found: false });
  });
});
