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

describe('belongsTo (a): Owner gesetzt, nur Kürzel zählt', () => {
  it('Token getrennt an Komma, Leerzeichen, Schrägstrich, ohne Beachtung der Schreibweise, auch bei PSNG', () => {
    for (const owner of ['AB', 'ab', 'XY, AB', 'XY/AB', 'XY AB', 'AB,XY']) {
      expect(belongsTo(todo({ Owner: owner }, 'bpsa'), anna, holders)).toBe(true);
      expect(belongsTo(todo({ Owner: owner }, 'psng'), anna, holders)).toBe(true);
    }
  });
  it('kein Teiltreffer im Token', () => {
    expect(belongsTo(todo({ Owner: 'ABC' }, 'bpsa'), anna, holders)).toBe(false);
    expect(belongsTo(todo({ Owner: 'XY' }, 'bpsa'), anna, holders)).toBe(false);
  });
  it('Owner gesetzt: Delegiert an und Koordination spielen keine Rolle mehr', () => {
    expect(belongsTo(todo({ Owner: 'XY', 'Delegiert an': 'Anna' }), anna, holders)).toBe(false);
    expect(belongsTo(todo({ Owner: 'XY', Modus: 'selbst' }), koord, holders)).toBe(false);
    expect(
      belongsTo(todo({ Owner: 'BM', Modus: 'delegieren', 'Delegiert an': 'Anna' }), koord, holders),
    ).toBe(true);
  });
});

describe('belongsTo (b): Owner leer, Delegiert an', () => {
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
  it('Delegiert an gesetzt: die Koordination bekommt das To-do nicht zusätzlich', () => {
    expect(belongsTo(todo({ Modus: 'selbst', 'Delegiert an': 'Anna' }), koord, holders)).toBe(
      false,
    );
  });
});

describe('belongsTo (c): Übergangsregel Koordination', () => {
  it('PSNG, Owner und Delegiert an leer, passender Modus, Person mit Rolle', () => {
    for (const mode of ['selbst', 'koordinieren', 'entscheiden']) {
      expect(belongsTo(todo({ Modus: mode }), koord, holders)).toBe(true);
    }
  });
  it('auch über die Liste der Inhaber, ohne Rolle an der Person', () => {
    const ben = makePerson({ name: 'Ben Muster', kuerzel: 'BM', roles: ['kern'] });
    expect(belongsTo(todo({ Modus: 'selbst' }), ben, ['Ben'])).toBe(true);
  });
  it('nicht bei Modus delegieren, ohne Modus, ohne Rolle oder bei BPSA', () => {
    expect(belongsTo(todo({ Modus: 'delegieren' }), koord, holders)).toBe(false);
    expect(belongsTo(todo({}), koord, holders)).toBe(false);
    expect(belongsTo(todo({ Modus: 'selbst' }), anna, [])).toBe(false);
    expect(belongsTo(todo({ Modus: 'selbst' }, 'bpsa'), koord, holders)).toBe(false);
  });
  it('„Wartet auf“ ändert nichts', () => {
    expect(belongsTo(todo({ Modus: 'delegieren', 'Wartet auf': 'Anna' }), anna, holders)).toBe(
      false,
    );
  });
});

describe('hasWord', () => {
  it('leeres Wort trifft nie, Sonderzeichen sind kein Regex', () => {
    expect(hasWord('a b', '')).toBe(false);
    expect(hasWord('x (y)', '(y)')).toBe(true);
    expect(hasWord('abc', 'a.c')).toBe(false);
  });
});
