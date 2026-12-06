import { describe, expect, it } from 'vitest';
import { clearAppendedRow, sameValue } from './appended';
import { MemorySheets } from './test-helpers';

const RANGE = 'Log!A1:C100';
const clear = (f: MemorySheets, written: (string | boolean)[]) =>
  clearAppendedRow(f, 'S', 'Log', RANGE, written);

describe('clearAppendedRow', () => {
  it('leert alle gefüllten Zellen der angehängten Zeile und löscht nichts', async () => {
    const f = new MemorySheets({
      Log: [
        ['Datum', 'Talk', 'Notiz'],
        ['01.12.2026', 'L001', 'alt'],
      ],
    });
    await f.append('S', 'Log!A1', ['06.12.2026', 'L002', 'neu']);
    await clear(f, ['06.12.2026', 'L002', 'neu']);
    expect(f.tabs['Log']).toEqual([
      ['Datum', 'Talk', 'Notiz'],
      ['01.12.2026', 'L001', 'alt'],
      ['', '', ''],
    ]);
    expect(f.writes.map((w) => w[0])).toEqual(['Log!A3', 'Log!B3', 'Log!C3']);
  });

  it('mehrere Treffer: die letzte Zeile', async () => {
    const f = new MemorySheets({
      Log: [
        ['A', 'B'],
        ['x', 'y'],
        ['z', 'z'],
        ['x', 'y'],
      ],
    });
    await clear(f, ['x', 'y']);
    expect(f.tabs['Log']?.[1]).toEqual(['x', 'y']);
    expect(f.tabs['Log']?.[3]).toEqual(['', '']);
  });

  it('Datum in anderer Schreibweise, Formel-Text und Wahrheitswerte passen', async () => {
    const f = new MemorySheets({
      Log: [
        ['A', 'B', 'C'],
        ['6.12.26', '=SUMME(1)', 'true'],
      ],
    });
    await clear(f, ['06.12.2026', '=SUMME(1)', true]);
    expect(f.tabs['Log']?.[1]).toEqual(['', '', '']);
  });

  it('kürzere Zeile (Google schneidet leere Zellen am Ende ab) passt', async () => {
    const f = new MemorySheets({ Log: [['A', 'B', 'C'], ['x']] });
    await clear(f, ['x', '', '']);
    expect(f.tabs['Log']?.[1]).toEqual(['']);
  });

  it('kein Treffer (Zelle geändert): conflict, nichts geschrieben', async () => {
    const f = new MemorySheets({
      Log: [
        ['A', 'B'],
        ['x', 'geändert'],
      ],
    });
    await expect(clear(f, ['x', 'y'])).rejects.toMatchObject({
      kind: 'conflict',
      message: 'Inzwischen im Sheet geändert. Nicht rückgängig gemacht.',
    });
    expect(f.writes).toEqual([]);
  });

  it('weitere Zellen hinter der Zeile gefüllt: conflict', async () => {
    const f = new MemorySheets({
      Log: [
        ['A', 'B', 'C'],
        ['x', 'y', 'dazu'],
      ],
    });
    await expect(clear(f, ['x', 'y'])).rejects.toMatchObject({ kind: 'conflict' });
  });

  it('schon geleert: conflict, Kopfzeile bleibt unangetastet', async () => {
    const f = new MemorySheets({
      Log: [
        ['A', 'B'],
        ['', ''],
      ],
    });
    await expect(clear(f, ['A', 'B'])).rejects.toMatchObject({ kind: 'conflict' });
    await expect(clear(f, ['', ''])).rejects.toMatchObject({ kind: 'conflict' });
    expect(f.writes).toEqual([]);
  });

  it('Schreibfehler wird durchgereicht', async () => {
    const f = new MemorySheets({ Log: [['A'], ['x']] });
    f.fail = true;
    await expect(clear(f, ['x'])).rejects.toMatchObject({ kind: 'forbidden' });
  });
});

describe('sameValue', () => {
  it('Text getrimmt, Datum nach Tag, Haken ohne Groß/Klein', () => {
    expect(sameValue(' a ', 'a')).toBe(true);
    expect(sameValue('a', 'b')).toBe(false);
    expect(sameValue('1.2.26', '01.02.2026')).toBe(true);
    expect(sameValue('02.02.2026', '01.02.2026')).toBe(false);
    expect(sameValue('TRUE', true)).toBe(true);
    expect(sameValue('false', false)).toBe(true);
    expect(sameValue('FALSE', true)).toBe(false);
  });
});
