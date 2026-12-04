import { describe, expect, it } from 'vitest';
import { makePerson } from '@/domain/people';
import { belongsTo, hasWord } from './belongs';
import { parseTodos } from './parse';
import { TODAY, TODO_HEADER } from './test-helpers';
import type { TodoSource } from './types';

const HEADER = [...TODO_HEADER, 'Owner', 'Kontext', 'Verknüpft'];
function todo(row: Record<string, string>, source: TodoSource = 'psng') {
  const values = [HEADER, HEADER.map((h) => row[h] ?? (h === 'ID' ? 'X1' : ''))];
  return parseTodos(values, TODAY, { source })[0]!;
}

const anna = makePerson({ name: 'Anna Beispiel', kuerzel: 'AB', roles: ['kern'] });
const koord = makePerson({ name: 'Ben Muster', kuerzel: 'BM', roles: ['kern', 'koordination'] });
const holders = ['Ben Muster'];

describe('belongsTo (a): Owner-Kürzel', () => {
  it('Token getrennt an Komma, Leerzeichen, Schrägstrich, ohne Beachtung der Schreibweise', () => {
    for (const owner of ['AB', 'ab', 'XY, AB', 'XY/AB', 'XY AB', 'AB,XY']) {
      expect(belongsTo(todo({ Owner: owner }, 'bpsa'), anna, holders)).toBe(true);
    }
  });
  it('kein Teiltreffer im Token', () => {
    expect(belongsTo(todo({ Owner: 'ABC' }, 'bpsa'), anna, holders)).toBe(false);
    expect(belongsTo(todo({ Owner: 'XY' }, 'bpsa'), anna, holders)).toBe(false);
  });
});

describe('belongsTo (b): Koordination ohne Owner', () => {
  it('PSNG, Owner leer, passender Modus, Person mit Rolle', () => {
    for (const mode of ['selbst', 'koordinieren', 'entscheiden']) {
      expect(belongsTo(todo({ Modus: mode }), koord, holders)).toBe(true);
    }
  });
  it('nicht bei Modus delegieren, ohne Modus, ohne Rolle, bei BPSA oder mit Owner', () => {
    expect(belongsTo(todo({ Modus: 'delegieren' }), koord, holders)).toBe(false);
    expect(belongsTo(todo({}), koord, holders)).toBe(false);
    expect(belongsTo(todo({ Modus: 'selbst' }), anna, [])).toBe(false);
    expect(belongsTo(todo({ Modus: 'selbst' }, 'bpsa'), koord, holders)).toBe(false);
    expect(belongsTo(todo({ Modus: 'selbst', Owner: 'XY' }), koord, holders)).toBe(false);
  });
});

describe('belongsTo (c): Delegiert an', () => {
  it('Alias mit Wortgrenze, Groß-/Kleinschreibung egal', () => {
    expect(belongsTo(todo({ 'Delegiert an': 'Meta, Anna' }), anna, holders)).toBe(true);
    expect(belongsTo(todo({ 'Delegiert an': 'anna und Meta' }), anna, holders)).toBe(true);
    expect(belongsTo(todo({ 'Delegiert an': 'Anna (extern)' }), anna, holders)).toBe(true);
  });
  it('kein Treffer mitten im Wort', () => {
    expect(belongsTo(todo({ 'Delegiert an': 'Annabelle' }), anna, holders)).toBe(false);
    expect(belongsTo(todo({ 'Delegiert an': 'Joanna' }), anna, holders)).toBe(false);
  });
  it('Umlaute zählen als Buchstaben', () => {
    const jorg = makePerson({ name: 'Jörg Test', kuerzel: 'JT' });
    expect(belongsTo(todo({ 'Delegiert an': 'Jörg' }), jorg, [])).toBe(true);
    expect(belongsTo(todo({ 'Delegiert an': 'Jörgen' }), jorg, [])).toBe(false);
    const al = makePerson({ name: 'Al Test', kuerzel: 'AT' });
    expect(belongsTo(todo({ 'Delegiert an': 'Älteste' }), al, [])).toBe(false);
    expect(belongsTo(todo({ 'Delegiert an': 'Ål' }), al, [])).toBe(false);
  });
});

describe('hasWord', () => {
  it('leeres Wort trifft nie, Sonderzeichen sind kein Regex', () => {
    expect(hasWord('a b', '')).toBe(false);
    expect(hasWord('x (y)', '(y)')).toBe(true);
    expect(hasWord('abc', 'a.c')).toBe(false);
  });
});
