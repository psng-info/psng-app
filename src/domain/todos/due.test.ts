import { describe, expect, it } from 'vitest';
import { DUE_GROUPS, dueGroupOf } from './due';
import { TODAY, todos } from './test-helpers';
import { groupByDue } from './view';

describe('dueGroupOf: geparkt und erledigt', () => {
  const t = todos([
    { Status: 'erledigt', Deadline: '01.11.2026' },
    { Status: 'verworfen', Deadline: '01.11.2026' },
    { Status: 'geparkt', Deadline: '01.11.2026' },
    { Status: 'geparkt' },
    { Status: 'offen', Deadline: '01.11.2026' },
  ]);
  it('nie Überfällig, Geparkt und Erledigt stehen am Ende', () => {
    expect(t.map((x) => dueGroupOf(x, TODAY))).toEqual([
      'Erledigt',
      'Erledigt',
      'Geparkt',
      'Geparkt',
      'Überfällig',
    ]);
    expect(DUE_GROUPS.slice(-2)).toEqual(['Geparkt', 'Erledigt']);
  });
  it('groupByDue ordnet die Gruppen in dieser Reihenfolge', () => {
    expect(groupByDue(t, TODAY).map((b) => b.key)).toEqual(['Überfällig', 'Geparkt', 'Erledigt']);
  });
});
