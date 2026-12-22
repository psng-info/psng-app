import { describe, expect, it } from 'vitest';
import {
  addFree,
  emptyQueue,
  parseQueue,
  queueCount,
  queueSummary,
  removeFree,
  sameQueue,
  serializeQueue,
  setFree,
  setNote,
} from './queue';

describe('Warteschlange', () => {
  it('zählt, fasst zusammen und entfernt bei leerem Text', () => {
    let q = setNote(emptyQueue(), 'todos', 'T1', ' erledigt ');
    q = setNote(q, 'people', 'p-a', 'x');
    q = setNote(q, 'talks', 'k', 'y');
    q = addFree(addFree(q, 'Neu eins'), '   ');
    expect(queueCount(q)).toBe(4);
    expect(queueSummary(q)).toBe('1 To-do · 1 Person · 1 Talk · 1 neu');
    expect(setNote(q, 'todos', 'T1', '').todos).toEqual({});
    expect(removeFree(q, 0).free).toEqual([]);
  });
  it('Bearbeiten ersetzt den Text und behält die Reihenfolge', () => {
    let q = setNote(emptyQueue(), 'todos', 'T1', 'alt');
    q = addFree(addFree(q, 'eins'), 'zwei');
    expect(setNote(q, 'todos', 'T1', ' neu ').todos).toEqual({ T1: 'neu' });
    expect(setFree(q, 0, ' anders ').free).toEqual(['anders', 'zwei']);
    expect(setFree(q, 0, '  ').free).toEqual(['zwei']);
    expect(q.free).toEqual(['eins', 'zwei']);
  });
  it('sameQueue erkennt geänderte, neue und entfernte Notizen', () => {
    const q = addFree(setNote(emptyQueue(), 'people', 'p-a', 'x'), 'eins');
    expect(sameQueue(q, addFree(setNote(emptyQueue(), 'people', 'p-a', 'x'), 'eins'))).toBe(true);
    expect(sameQueue(q, setNote(q, 'people', 'p-a', 'y'))).toBe(false);
    expect(sameQueue(q, setNote(q, 'todos', 'T1', 'z'))).toBe(false);
    expect(sameQueue(q, removeFree(q, 0))).toBe(false);
    expect(sameQueue(q, setFree(q, 0, 'zwei'))).toBe(false);
  });
  it('speichert nie Notizen zu Personen', () => {
    const q = setNote(setNote(emptyQueue(), 'people', 'p-anna', 'geheim'), 'todos', 'T1', 'ok');
    const raw = serializeQueue(q);
    expect(raw).not.toContain('geheim');
    expect(parseQueue(raw).todos).toEqual({ T1: 'ok' });
    expect(parseQueue(raw).people).toEqual({});
  });
  it('kaputtes JSON ergibt leere Schlange', () => {
    expect(parseQueue('{')).toEqual(emptyQueue());
    expect(parseQueue(null)).toEqual(emptyQueue());
    expect(parseQueue('[1]').free).toEqual([]);
  });
});
