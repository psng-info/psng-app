import type { Values } from '@/domain/rows';
import { SheetsError, type SheetsAdapter } from './SheetsAdapter';
import { parseCell, splitRange } from './table';

/**
 * Kleines Sheet im Speicher für Tests: Tabs nach Name, `batchGet` liefert Kopien, `updateCell` schreibt als
 * Text (wie FORMATTED_VALUE), `append` hängt an. `writes` merkt sich jede geschriebene Zelle.
 */
export class MemorySheets implements SheetsAdapter {
  writes: [string, string | boolean][] = [];
  fail = false;
  constructor(public tabs: Record<string, Values>) {}

  batchGet(_id: string, ranges: string[]): Promise<Values[]> {
    return Promise.resolve(
      ranges.map((r) => (this.tabs[splitRange(r).tab] ?? []).map((row) => [...row])),
    );
  }

  updateCell(_id: string, a1: string, v: string | boolean): Promise<void> {
    if (this.fail) return Promise.reject(new SheetsError('forbidden', 'Keine Freigabe.'));
    this.writes.push([a1, v]);
    const { tab, cells } = splitRange(a1);
    const at = parseCell(cells);
    const rows = this.tabs[tab];
    if (at && rows) {
      const row = (rows[at.row - 1] ??= []);
      while (row.length <= at.col) row.push('');
      row[at.col] =
        typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : v.replace(/^'(?=[=+\-@])/, '');
    }
    return Promise.resolve();
  }

  append(_id: string, range: string, row: (string | boolean)[]): Promise<number | null> {
    if (this.fail) return Promise.reject(new SheetsError('forbidden', 'Keine Freigabe.'));
    const rows = (this.tabs[splitRange(range).tab] ??= []);
    rows.push(
      row.map((v) =>
        typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : v.replace(/^'(?=[=+\-@])/, ''),
      ),
    );
    return Promise.resolve(rows.length);
  }
}
