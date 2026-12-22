import { describe, expect, it } from 'vitest';
import { parseTimeline } from './parse';
import { day } from './test-helpers';

const HEAD = [
  'ID',
  'Start',
  'Ende',
  'Genauigkeit',
  'Titel',
  'Zeile',
  'Status',
  'Größe',
  'Quelle',
  'Link',
  'Notiz',
];
const rows = (...r: Record<string, string>[]) => [
  HEAD,
  ...r.map((o) => HEAD.map((h) => o[h] ?? '')),
];
const ok = { Start: '01.02.2027', Titel: 'Probe', Zeile: 'events', Status: 'Geplant' };

describe('parseTimeline', () => {
  it('liest eine vollständige Zeile', () => {
    const { items, issues } = parseTimeline(
      rows({
        ...ok,
        ID: 'TL07',
        Ende: '03.02.2027',
        Genauigkeit: 'Monat',
        Größe: '7',
        Link: 'https://example.org',
      }),
    );
    expect(issues).toEqual([]);
    expect(items[0]).toMatchObject({
      id: 'TL07',
      lane: 'Events',
      status: 'geplant',
      precision: 'Monat',
      size: 3,
      link: 'https://example.org',
      end: day(2027, 2, 3),
    });
  });

  it('setzt Standardwerte und verwirft fremde Links', () => {
    const { items } = parseTimeline(rows({ ...ok, Größe: 'viel', Link: 'javascript:alert(1)' }));
    expect(items[0]).toMatchObject({ id: 'Zeile 2', size: 1, precision: 'Tag', link: '' });
  });

  it('überspringt leere Zeilen', () => {
    expect(parseTimeline(rows({}, ok)).items).toHaveLength(1);
    expect(parseTimeline(null)).toEqual({ items: [], issues: [] });
  });

  it.each([
    [{ Titel: '' }, 'Titel fehlt'],
    [{ Start: '' }, 'Start fehlt oder ist ungültig'],
    [{ Start: '31.02.2027' }, 'Start fehlt oder ist ungültig'],
    [{ Ende: 'bald' }, 'Ende ist ungültig'],
    [{ Ende: '01.01.2027' }, 'Ende liegt vor Start'],
    [{ Zeile: 'Lectures' }, 'Zeile ist unbekannt'],
    [{ Status: 'vielleicht' }, 'Status ist unbekannt'],
  ])('meldet %o', (over, problem) => {
    const result = parseTimeline(rows({ ...ok, ...over }));
    expect(result.items).toEqual([]);
    expect(result.issues).toEqual([{ row: 2, id: 'Zeile 2', problem }]);
  });
});
