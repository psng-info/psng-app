import { describe, expect, it } from 'vitest';
import { modelOf } from '@/domain/talks/test-helpers';
import { lectureItems } from './lectures';
import { TODAY } from './test-helpers';

const talk = (over: Record<string, string>) => ({
  Datum: '10.01.2027',
  Speaker: 'Alex Muster',
  Titel: 'Probevortrag',
  Status: 'fix',
  ...over,
});
const itemsOf = (...lectures: Record<string, string>[]) =>
  lectureItems(modelOf({ lectures }, TODAY).talks, TODAY);

describe('lectureItems', () => {
  it('überspringt Talks ohne Datum, abgesagte und pausierte', () => {
    expect(
      itemsOf(talk({ Datum: '' }), talk({ Status: 'abgesagt' }), talk({ Status: 'pausiert' })),
    ).toEqual([]);
  });

  it.each([
    [{ Datum: '01.12.2026' }, 'umgesetzt'],
    [{ Status: 'veröffentlicht' }, 'umgesetzt'],
    [{ Status: 'Idee' }, 'offen'],
    [{}, 'geplant'],
  ])('Status für %o ist %s', (over, status) => {
    expect(itemsOf(talk(over))[0]?.status).toBe(status);
  });

  it('übernimmt Größe, Reihe und Namen', () => {
    const [big] = itemsOf(talk({ 'TN gesamt': '50', Reihe: 'BPSA', Titel: '' }));
    expect(big).toMatchObject({
      lane: 'Lectures',
      size: 3,
      isTalk: true,
      isBpsa: true,
      title: 'Alex Muster',
      note: 'Alex Muster',
      source: 'Lecture-Sheet',
    });
    expect(itemsOf(talk({ 'TN gesamt': '20' }))[0]?.size).toBe(2);
    expect(itemsOf(talk({}))[0]?.size).toBe(1);
  });
});
