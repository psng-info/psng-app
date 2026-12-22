import { describe, expect, it } from 'vitest';
import { sourceLinks, textLinks } from './sources';

const defaults = {
  meetings: 'https://example.org/meetings',
  wiki: 'https://example.org/wiki',
  lectures: 'https://example.org/lectures',
};

describe('sourceLinks', () => {
  it('schreibt Protokolle aus und nutzt den Link aus dem Sheet', () => {
    expect(sourceLinks('#034', 'https://example.org/34', defaults)).toEqual([
      { text: 'Meeting-Protokoll #034', href: 'https://example.org/34' },
    ]);
  });

  it('ordnet mehrere Links der Reihe nach zu', () => {
    const link = 'https://example.org/1 https://example.org/2';
    expect(sourceLinks('#036, #037', link, defaults)).toEqual([
      { text: 'Meeting-Protokoll #036', href: 'https://example.org/1' },
      { text: 'Meeting-Protokoll #037', href: 'https://example.org/2' },
    ]);
    expect(sourceLinks('#034, Audit', link, defaults)[1]).toEqual({
      text: 'Audit',
      href: 'https://example.org/2',
    });
  });

  it('fällt ohne Link auf bekannte Dokumente zurück, sonst bleibt es Text', () => {
    expect(sourceLinks('#001', '', defaults)[0]?.href).toBe(defaults.meetings);
    expect(sourceLinks('Wiki, Finanzen', '', defaults)).toEqual([
      { text: 'Wiki, Finanzen', href: defaults.wiki },
    ]);
    expect(sourceLinks('Lecture-Sheet', '', defaults)[0]?.href).toBe(defaults.lectures);
    expect(sourceLinks('Idee, 22.12.', '', defaults)).toEqual([
      { text: 'Idee, 22.12.', href: null },
    ]);
  });

  it('zeigt Links ohne Quelle und lässt anderes als http weg', () => {
    expect(sourceLinks('', 'https://example.org/x', defaults)).toEqual([
      { text: 'Link', href: 'https://example.org/x' },
    ]);
    expect(sourceLinks('', 'javascript:alert(1)', defaults)).toEqual([]);
  });
});

describe('textLinks', () => {
  it('macht To-dos, Talks und Webadressen klickbar', () => {
    expect(textLinks('Siehe T52 und L012, https://example.org/a.')).toEqual([
      { text: 'Siehe ', href: null },
      { text: 'T52', href: '#/todos/alle/T52' },
      { text: ' und ', href: null },
      { text: 'L012', href: '#/talks/L012' },
      { text: ', ', href: null },
      { text: 'https://example.org/a', href: 'https://example.org/a' },
      { text: '.', href: null },
    ]);
    expect(textLinks('TL05 bleibt Text')).toEqual([{ text: 'TL05 bleibt Text', href: null }]);
  });
});
