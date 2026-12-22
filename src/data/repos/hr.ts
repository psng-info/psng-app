import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatDate } from '@/domain/dates';
import { checkEdit, cellText, HR_BOOL, type HrRaw, type HrSet } from '@/domain/hr';
import { headerOf, rowsOf, type Values } from '@/domain/rows';
import { norm, yes } from '@/domain/text';
import { useSheets } from '../AdapterContext';
import { RANGES, REFETCH, SHEET_IDS, STALE_MS, TABS } from '../config';
import { clearAppendedRow, sameValue } from '../sheets/appended';
import { SheetsError, type SheetsAdapter } from '../sheets/SheetsAdapter';
import { safeRow } from '../sheets/cellValue';
import { a1, quoteTab, requireColumns } from '../sheets/table';
import { checkCellLength, invalidateWhenIdle, writeCells } from '../sheets/write';

export const HR_QUERY_KEY = ['hr'] as const;
/** HR-Daten sind personenbezogen: nie offline speichern, auch nicht über Persister. */
export const HR_META = { persist: false } as const;

/** Ein batchGet für die fünf HR-Tabs. Das Modell baut `buildPeople` in der Domain. */
export function useHrData() {
  const sheets = useSheets();
  return useQuery({
    queryKey: HR_QUERY_KEY,
    meta: HR_META,
    staleTime: STALE_MS.hr,
    refetchInterval: REFETCH.hr,
    queryFn: async (): Promise<HrRaw> => {
      const r = RANGES.hr;
      const [kandidaten, abbrueche, formular, notizen, members] = await sheets.batchGet(
        SHEET_IDS.hr,
        [r.kandidaten, r.abbrueche, r.formular, r.notizen, r.members],
      );
      return {
        kandidaten: kandidaten ?? [],
        abbrueche: abbrueche ?? [],
        formular: formular ?? [],
        notizen: notizen ?? [],
        members: members ?? [],
      };
    },
  });
}

const nameOf = (row: Record<string, string | number>) =>
  norm([row['Vorname'], row['Nachname']].filter(Boolean).join(' '));

/** Sheet-Zeilennummer der Person im Tab Kandidaten. Wirft, wenn sie fehlt oder der Name doppelt vorkommt. */
export function findCandidateRow(values: Values, name: string): number {
  const target = norm(name);
  const hits = rowsOf(values).filter((r) => nameOf(r) === target);
  if (hits.length !== 1) {
    throw new SheetsError(
      'row_missing',
      hits.length === 0
        ? 'Zeile in Kandidaten nicht gefunden. Neu laden und nochmal versuchen.'
        : 'Name kommt in Kandidaten mehrfach vor. Bitte im Sheet ändern.',
    );
  }
  return hits[0]?._row ?? 0;
}

/** Was `writeCandidate` geändert hat, zum Zurücknehmen: je Zelle Spalte, Wert davor (wie gelesen) und danach. */
export interface CandidateChange {
  /** Name wie beim Schreiben, daraus wird die Zeile wiedergefunden. */
  name: string;
  cells: { col: string; before: string; after: string | boolean }[];
}

/**
 * Schreibt einzelne Zellen in den Tab Kandidaten. Liest die Tabelle vorher frisch,
 * findet die Zeile über den Namen und die Spalten über die Kopfzeile. Nie für Abbrüche.
 * Gibt die Änderung samt den Werten davor zurück (`null`, wenn nichts zu schreiben war).
 *
 * `expected` sind die Zellwerte, die vorher angezeigt wurden (Haken als TRUE/FALSE). Steht im Sheet
 * inzwischen etwas anderes, wird nichts geschrieben: `conflict`.
 */
export async function writeCandidate(
  sheets: SheetsAdapter,
  name: string,
  set: HrSet,
  expected?: Record<string, string>,
): Promise<CandidateChange | null> {
  const edit = checkEdit(set);
  const cols = Object.keys(edit);
  if (cols.length === 0) return null;
  const [fresh] = await sheets.batchGet(SHEET_IDS.hr, [RANGES.hr.kandidaten]);
  const values = fresh ?? [];
  const header = requireColumns(values, ['Vorname', 'Nachname', ...cols], TABS.kandidaten);
  const row = findCandidateRow(values, name);
  const current = values[row - 1] ?? [];
  for (const col of cols) {
    const shown = expected?.[col];
    if (shown === undefined) continue;
    const now = String(current[header.indexOf(col)] ?? '');
    // Ein leerer Haken und FALSE bedeuten dasselbe.
    const same = HR_BOOL.has(col) ? yes(now) === yes(shown) : sameValue(now, shown);
    if (!same) {
      throw new SheetsError(
        'conflict',
        `„${col}“ wurde inzwischen im Sheet geändert. Nicht geschrieben.`,
      );
    }
  }
  const change: CandidateChange = {
    name,
    cells: Object.entries(edit).map(([col, after]) => ({
      col,
      before: String(current[header.indexOf(col)] ?? ''),
      after,
    })),
  };
  await writeCells(
    sheets,
    SHEET_IDS.hr,
    Object.entries(edit).map(([col, v]) => ({
      a1: a1(TABS.kandidaten, header.indexOf(col), row),
      value: v,
    })),
  );
  return change;
}

/**
 * Änderung an einer Kandidat:in zurücknehmen: frisch lesen, Zeile über den Namen finden, prüfen, dass jede Zelle noch
 * den geschriebenen Wert hat (Haken und Datum wie gelesen verglichen), sonst `conflict`. Dann die alten Werte zurück.
 */
export async function revertCandidate(
  sheets: SheetsAdapter,
  change: CandidateChange,
): Promise<void> {
  const [fresh] = await sheets.batchGet(SHEET_IDS.hr, [RANGES.hr.kandidaten]);
  const values = fresh ?? [];
  const header = requireColumns(
    values,
    ['Vorname', 'Nachname', ...change.cells.map((c) => c.col)],
    TABS.kandidaten,
  );
  const row = findCandidateRow(values, change.name);
  const current = values[row - 1] ?? [];
  for (const c of change.cells) {
    if (!sameValue(String(current[header.indexOf(c.col)] ?? ''), c.after)) {
      throw new SheetsError('conflict', 'Inzwischen im Sheet geändert. Nicht rückgängig gemacht.');
    }
  }
  await writeCells(
    sheets,
    SHEET_IDS.hr,
    change.cells.map((c) => ({
      a1: a1(TABS.kandidaten, header.indexOf(c.col), row),
      // Ein Haken, der vorher leer war, bleibt leer, sonst als Haken (TRUE/FALSE) zurück.
      value: HR_BOOL.has(c.col) && c.before !== '' ? c.before.toUpperCase() === 'TRUE' : c.before,
    })),
  );
}

/** Wendet eine Änderung auf eine Kopie der Rohwerte an (für optimistische Anzeige). */
export function applyEdit(values: Values, name: string, set: HrSet): Values {
  const edit = checkEdit(set);
  const header = headerOf(values);
  const row = findCandidateRow(values, name);
  const next = values.map((r) => [...r]);
  const cells = (next[row - 1] ??= []);
  for (const [col, v] of Object.entries(edit)) {
    const ci = header.indexOf(col);
    if (ci < 0) continue;
    while (cells.length <= ci) cells.push('');
    cells[ci] = cellText(v);
  }
  return next;
}

export interface UpdateCandidate {
  /** Person laut Modell (nur zur Zuordnung, nicht zum Schreiben). */
  key: string;
  /** Anzeigename, daraus wird die Zeile gefunden. */
  name: string;
  set: HrSet;
}

const MUTATION_KEY = ['hr', 'update'] as const;
const NOTE_KEY = ['hr', 'note'] as const;
/** Alle Schreibaktionen der HR-Daten (Präfix von `MUTATION_KEY` und `NOTE_KEY`): Neuladen erst, wenn keine mehr läuft. */
const HR_WRITE_KEY = ['hr'] as const;

/** Schreibt Änderungen an einer Kandidat:in. Optimistisch, bei Fehler Rücksetzen auf den alten Stand. */
export function useUpdateCandidate() {
  const sheets = useSheets();
  const qc = useQueryClient();
  return useMutation({
    mutationKey: MUTATION_KEY,
    mutationFn: ({ name, set }: UpdateCandidate) => writeCandidate(sheets, name, set),
    onMutate: async ({ name, set }) => {
      await qc.cancelQueries({ queryKey: HR_QUERY_KEY });
      const previous = qc.getQueryData<HrRaw>(HR_QUERY_KEY);
      if (previous) {
        try {
          qc.setQueryData<HrRaw>(HR_QUERY_KEY, {
            ...previous,
            kandidaten: applyEdit(previous.kandidaten, name, set),
          });
        } catch {
          // Zeile im Cache nicht eindeutig: keine optimistische Anzeige, das Schreiben prüft selbst.
        }
      }
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) qc.setQueryData(HR_QUERY_KEY, ctx.previous);
    },
    onSettled: () => invalidateWhenIdle(qc, HR_WRITE_KEY, HR_QUERY_KEY),
  });
}

/** Quelle der Zeilen, die die App im Tab Notizen anlegt. */
export const NOTE_SOURCE = 'Orga-App';

export interface NewNote {
  /** Voller Name wie im Modell (`Person.name`). */
  person: string;
  text: string;
  /** Vorname der angemeldeten Person. */
  von: string;
  today: Date;
}

/** Eine Notizzeile in Kopfzeilen-Reihenfolge. Quelle und Von nur, wenn die Spalten existieren. */
function noteRow(header: string[], n: NewNote): string[] {
  const by: Record<string, string> = {
    Datum: formatDate(n.today),
    Person: n.person,
    Quelle: NOTE_SOURCE,
    Notiz: n.text,
    Von: n.von,
  };
  return header.map((h) => by[h] ?? '');
}

/**
 * Hängt eine Notiz als neue Zeile an den Tab Notizen. Liest die Kopfzeile frisch, Spalten über den Namen.
 * Gibt die angehängte Zeile zurück (für ein Rückgängig mit `clearCandidateNote`). Leerer Text: nichts tun, `null`.
 */
export async function addCandidateNote(
  sheets: SheetsAdapter,
  n: NewNote,
): Promise<string[] | null> {
  const text = n.text.trim();
  if (!text) return null;
  const [fresh] = await sheets.batchGet(SHEET_IDS.hr, [RANGES.hr.notizen]);
  const header = requireColumns(fresh ?? [], ['Datum', 'Person', 'Notiz'], TABS.notizen);
  const written = noteRow(header, { ...n, text });
  const row = safeRow(written);
  checkCellLength(row);
  await sheets.append(SHEET_IDS.hr, `${quoteTab(TABS.notizen)}!A1`, row);
  return written;
}

/** Notiz zurücknehmen: die angehängte Zeile (`written` aus `addCandidateNote`) wird geleert, nicht gelöscht. */
export const clearCandidateNote = (
  sheets: SheetsAdapter,
  written: (string | boolean)[],
): Promise<void> =>
  clearAppendedRow(sheets, SHEET_IDS.hr, TABS.notizen, RANGES.hr.notizen, written);

/** Schreibt eine Notiz. Optimistisch: die Zeile erscheint sofort, bei Fehler Rücksetzen auf den alten Stand. */
export function useAddCandidateNote() {
  const sheets = useSheets();
  const qc = useQueryClient();
  return useMutation({
    mutationKey: NOTE_KEY,
    mutationFn: (n: NewNote) => addCandidateNote(sheets, n),
    onMutate: async (n) => {
      await qc.cancelQueries({ queryKey: HR_QUERY_KEY });
      const previous = qc.getQueryData<HrRaw>(HR_QUERY_KEY);
      const text = n.text.trim();
      if (previous && text) {
        const header = headerOf(previous.notizen);
        if (header.length > 0) {
          qc.setQueryData<HrRaw>(HR_QUERY_KEY, {
            ...previous,
            notizen: [...previous.notizen, noteRow(header, { ...n, text })],
          });
        }
      }
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) qc.setQueryData(HR_QUERY_KEY, ctx.previous);
    },
    onSettled: () => invalidateWhenIdle(qc, HR_WRITE_KEY, HR_QUERY_KEY),
  });
}
