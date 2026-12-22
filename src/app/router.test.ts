import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { isLegacyMeine, navigate, parseHash, todosHash, useHashRoute } from './router';

afterEach(() => {
  window.location.hash = '';
});

describe('parseHash', () => {
  it('nimmt todos (Meine) als Standard und Fallback', () => {
    expect(parseHash('')).toEqual({ view: 'todos' });
    expect(parseHash('#/')).toEqual({ view: 'todos' });
    expect(parseHash('#/unbekannt')).toEqual({ view: 'todos' });
  });
  it('führt den alten Link #/meine zu todos', () => {
    expect(parseHash('#/meine')).toEqual({ view: 'todos' });
    expect(isLegacyMeine('#/meine')).toBe(true);
    expect(isLegacyMeine('#/meine/')).toBe(true);
    expect(isLegacyMeine('#/meinex')).toBe(false);
    expect(isLegacyMeine('#/todos')).toBe(false);
  });
  it('erkennt talks ohne und mit Schlüssel', () => {
    expect(parseHash('#/talks')).toEqual({ view: 'talks' });
    expect(parseHash('#/talks/')).toEqual({ view: 'talks' });
  });
  it('erkennt todos und kandidaten', () => {
    expect(parseHash('#/todos')).toEqual({ view: 'todos' });
    expect(parseHash('#/kandidaten')).toEqual({ view: 'kandidaten' });
  });
  it('erkennt start', () => {
    expect(parseHash('#/start')).toEqual({ view: 'start' });
  });
  it('erkennt bpsa', () => {
    expect(parseHash('#/bpsa')).toEqual({ view: 'bpsa' });
  });
  it('erkennt timeline', () => {
    expect(parseHash('#/timeline')).toEqual({ view: 'timeline' });
  });
  it('erkennt einstellungen und hilfe', () => {
    expect(parseHash('#/einstellungen')).toEqual({ view: 'einstellungen' });
    expect(parseHash('#/hilfe')).toEqual({ view: 'hilfe' });
  });
  it('liest die To-do-ID aus #/todos/<id>', () => {
    expect(parseHash('#/todos/T07')).toEqual({ view: 'todos', param: 'T07' });
    expect(parseHash('#/todos/')).toEqual({ view: 'todos' });
    expect(parseHash('#/todos/%E0%A4%A')).toEqual({ view: 'todos' });
  });
  it('erkennt Alle und Alle mit Detail', () => {
    expect(parseHash('#/todos/alle')).toEqual({ view: 'todos', scope: 'alle' });
    expect(parseHash('#/todos/alle/')).toEqual({ view: 'todos', scope: 'alle' });
    expect(parseHash('#/todos/alle/T07')).toEqual({ view: 'todos', scope: 'alle', param: 'T07' });
    expect(parseHash('#/todos/alle/%E0%A4%A')).toEqual({ view: 'todos', scope: 'alle' });
  });
  it('baut Hashes für Meine und Alle', () => {
    expect(todosHash('meine')).toBe('#/todos');
    expect(todosHash('alle')).toBe('#/todos/alle');
    expect(todosHash('meine', 'T07')).toBe('#/todos/T07');
    expect(todosHash('alle', 'T07')).toBe('#/todos/alle/T07');
  });
  it('dekodiert den Talk-Schlüssel', () => {
    expect(parseHash('#/talks/12.03.2027%20%C2%B7%20Anna')).toEqual({
      view: 'talks',
      param: '12.03.2027 · Anna',
    });
  });
  it('ignoriert kaputte Kodierung', () => {
    expect(parseHash('#/talks/%E0%A4%A')).toEqual({ view: 'talks' });
  });
});

describe('useHashRoute', () => {
  it('folgt navigate()', () => {
    const { result } = renderHook(() => useHashRoute());
    expect(result.current.view).toBe('todos');
    act(() => {
      navigate('talks', 'a b');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(result.current).toEqual({ view: 'talks', param: 'a b' });
    act(() => {
      navigate('todos');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(result.current).toEqual({ view: 'todos' });
  });
});
