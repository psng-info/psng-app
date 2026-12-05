import { describe, expect, it } from 'vitest';
import { CELEBRATION_LINES, pickCelebrationLine, shouldCelebrate } from './celebrate';

describe('shouldCelebrate', () => {
  it('feiert bei 1 auf 0 durch Abhaken', () => {
    expect(shouldCelebrate(1, 0, true)).toBe(true);
    expect(shouldCelebrate(4, 0, true)).toBe(true);
  });
  it('feiert nicht beim Laden mit leerer Liste', () => {
    expect(shouldCelebrate(null, 0, true)).toBe(false);
    expect(shouldCelebrate(0, 0, true)).toBe(false);
  });
  it('feiert nicht ohne Abhaken oder bei Rest', () => {
    expect(shouldCelebrate(1, 0, false)).toBe(false);
    expect(shouldCelebrate(3, 2, true)).toBe(false);
  });
});

describe('pickCelebrationLine', () => {
  it('liefert für jeden Zufallswert eine Zeile aus der Liste', () => {
    for (const r of [0, 0.2, 0.5, 0.999, 1]) {
      expect(CELEBRATION_LINES).toContain(pickCelebrationLine(r));
    }
  });
  it('ist deterministisch', () => {
    expect(pickCelebrationLine(0)).toBe(CELEBRATION_LINES[0]);
  });
});
