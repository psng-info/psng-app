import { parseDate } from '@/domain/dates';
import { safeCell } from './cellValue';
import { SheetsError, type SheetsAdapter } from './SheetsAdapter';
import { a1 } from './table';
import { writeCells } from './write';

/** Wahrheitswerte kommen als TRUE/FALSE zurück, alles andere als Text. */
const asText = (v: string | boolean): string =>
  typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : v.trim();

/**
 * Gleicher Zellinhalt? Text getrimmt, ein führendes Apostroph (Formelschutz) zählt nicht, Groß/Klein bei TRUE/FALSE
 * nicht, und zwei Datumsangaben sind gleich, wenn sie denselben Tag meinen (6.12.26 = 06.12.2026).
 */
export function sameValue(read: string, written: string | boolean): boolean {
  const w = asText(written);
  const r = read.trim();
  if (r === w || r === safeCell(w)) return true;
  if (typeof written === 'boolean') return r.toUpperCase() === w;
  const dr = parseDate(r);
  const dw = parseDate(w);
  return !!dr && !!dw && +dr === +dw;
}

/** Passt die gelesene Zeile genau zu dem, was geschrieben wurde? Zellen dahinter müssen leer sein. */
function matches(row: string[], written: (string | boolean)[]): boolean {
  const cells = row.map((v) => v ?? '');
  return (
    written.every((w, i) => sameValue(cells[i] ?? '', w)) &&
    cells.slice(written.length).every((c) => c.trim() === '')
  );
}

/**
 * Nimmt eine per `append` angehängte Zeile zurück, ohne Zeilen zu löschen: alle gefüllten Zellen werden auf leer gesetzt.
 *
 * Liest `range` frisch (muss in Zeile 1 mit der Kopfzeile beginnen) und sucht die Zeile, deren Zellen genau
 * `written` entsprechen (in Kopfzeilen-Reihenfolge, wie angehängt). Mehrere Treffer: die letzte. Kein Treffer (jemand hat
 * die Zeile geändert oder entfernt): `conflict`, nichts geschrieben. Die leere Zeile bleibt im Sheet stehen, die
 * Ansichten überspringen sie, weil ihnen die Schlüsselspalten fehlen.
 */
export async function clearAppendedRow(
  sheets: SheetsAdapter,
  spreadsheetId: string,
  tab: string,
  range: string,
  written: (string | boolean)[],
): Promise<void> {
  const [fresh] = await sheets.batchGet(spreadsheetId, [range]);
  const values = fresh ?? [];
  let found = -1;
  if (written.some((w) => asText(w) !== '')) {
    for (let i = values.length - 1; i >= 1; i--) {
      if (matches(values[i] ?? [], written)) {
        found = i;
        break;
      }
    }
  }
  if (found < 0) {
    throw new SheetsError('conflict', 'Inzwischen im Sheet geändert. Nicht rückgängig gemacht.');
  }
  const row = values[found] ?? [];
  const cells = row.flatMap((v, c) =>
    (v ?? '') === '' ? [] : [{ a1: a1(tab, c, found + 1), value: '' }],
  );
  await writeCells(sheets, spreadsheetId, cells);
}
