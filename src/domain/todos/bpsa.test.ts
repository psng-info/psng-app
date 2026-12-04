import { describe, expect, it } from 'vitest';
import fixture from '../../../tests/fixtures/bpsa.json';
import { contextOptions, EMPTY_BPSA_FILTERS, filterBpsa, type BpsaFilters } from './bpsa';
import { parseTodos } from './parse';
import { TODAY } from './test-helpers';

const t = parseTodos(fixture.bpsa, TODAY, { source: 'bpsa' });
const f = (over: Partial<BpsaFilters>): BpsaFilters => ({ ...EMPTY_BPSA_FILTERS, ...over });
const ids = (list: ReturnType<typeof filterBpsa>) => list.map((x) => x.id);

describe('filterBpsa', () => {
  it('Standard: nur offen und läuft', () => {
    expect(ids(filterBpsa(t, EMPTY_BPSA_FILTERS)).sort()).toEqual(['B01', 'B02', 'B03']);
  });
  it('Status alle und einzelner Status', () => {
    expect(filterBpsa(t, f({ status: 'alle' }))).toHaveLength(6);
    expect(ids(filterBpsa(t, f({ status: 'erledigt' })))).toEqual(['B04']);
    expect(ids(filterBpsa(t, f({ status: 'wartet' })))).toEqual(['B05']);
  });
  it('Kontext, Prio, Bereich, Suche', () => {
    expect(ids(filterBpsa(t, f({ status: 'alle', context: 'Beide' }))).sort()).toEqual([
      'B01',
      'B05',
    ]);
    expect(ids(filterBpsa(t, f({ prio: 'A' }))).sort()).toEqual(['B01', 'B03']);
    expect(ids(filterBpsa(t, f({ area: 'Website' })))).toEqual(['B02']);
    expect(ids(filterBpsa(t, f({ q: 'verweis ins leere' })))).toEqual(['B02']);
  });
  it('sortiert überfällige zuerst', () => {
    expect(ids(filterBpsa(t, EMPTY_BPSA_FILTERS))[0]).toBe('B03');
  });
});

describe('contextOptions', () => {
  it('zählt alle Status', () => {
    expect(contextOptions(t).map((o) => [o.value, o.count])).toEqual([
      ['Beide', 2],
      ['BPSA', 3],
      ['PSNG', 1],
    ]);
  });
});
