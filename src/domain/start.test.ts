import { describe, expect, it } from 'vitest';
import { makePerson } from './people';
import { longDay, mineSummary } from './start';
import { parseTodos } from './todos';

const today = new Date(2026, 11, 22);
const person = makePerson({ name: 'Anna Alt', kuerzel: 'AA' });
const summary = (...deadlines: string[]) =>
  mineSummary(
    parseTodos(
      [
        ['ID', 'To-do', 'Status', 'Deadline', 'Owner'],
        ...deadlines.map((d, i) => [`T0${i + 1}`, 'Beispiel', 'offen', d, 'AA']),
        ['T90', 'Fremd', 'offen', '01.12.2026', 'BB'],
      ],
      today,
    ),
    today,
    { person, includeBpsa: false },
  );

describe('mineSummary', () => {
  it('nennt zuerst, was eilt, und nur eigene To-dos', () => {
    expect(summary('01.12.2026', '24.12.2026', '01.03.2027')).toBe('1 überfällig, 1 diese Woche');
    expect(summary('24.12.2026')).toBe('1 diese Woche');
  });
  it('ohne Eile die Zahl der offenen, sonst nichts offen', () => {
    expect(summary('01.03.2027', '')).toBe('2 offen, nichts davon eilt');
    expect(summary()).toBe('Nichts offen');
  });
});

describe('longDay', () => {
  it('schreibt Wochentag und Monat aus', () => {
    expect(longDay(today)).toBe('Dienstag, 22. Dezember');
  });
});
