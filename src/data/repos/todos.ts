import { useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query';
import { startOfDay } from '@/domain/dates';
import { headerOf, type Values } from '@/domain/rows';
import {
  appendNote,
  completePatch,
  findTodoRow,
  hasOwnerColumn,
  newTodoRow,
  nextTodoId,
  restorePatch,
  validateNewTodo,
  withAppendedRow,
  withCells,
  type NewTodoInput,
  type PreviousState,
} from '@/domain/todos';
import { useSheets } from '../AdapterContext';
import { RANGES, REFETCH, SHEET_IDS, STALE_MS, TABS } from '../config';
import { SheetsError, type SheetsAdapter } from '../sheets/SheetsAdapter';
import { safeCell, safeRow } from '../sheets/cellValue';
import { sameValue } from '../sheets/appended';
import { a1, quoteTab, requireColumns } from '../sheets/table';
import { checkCellLength, invalidateWhenIdle, writeCells, type CellWrite } from '../sheets/write';

export const TODOS_KEY = ['todos'] as const;

const missing = (id: string): SheetsError =>
  new SheetsError(
    'row_missing',
    `Zeile für ${id} nicht gefunden. Neu laden und nochmal versuchen.`,
  );

/** Der Tab To-dos frisch gelesen (nie aus dem Cache, ADR: vor jedem Schreiben neu lesen). */
async function readTab(sheets: SheetsAdapter): Promise<Values> {
  const [values] = await sheets.batchGet(SHEET_IDS.todos, [RANGES.todos]);
  return values ?? [];
}

/** Zellen einer Zeile, Spalten über den Kopfzeilen-Namen. Fehlende optionale Spalten werden übersprungen. */
function rowCells(header: string[], sheetRow: number, patch: Record<string, string>): CellWrite[] {
  return Object.entries(patch).flatMap(([name, value]) => {
    const col = header.indexOf(name);
    return col < 0 ? [] : [{ a1: a1(TABS.todos, col, sheetRow), value }];
  });
}

/** Wie oft eine ID in der Spalte ID vorkommt. */
function idCount(values: Values, header: string[], id: string): number {
  const c = header.indexOf('ID');
  return values.slice(1).filter((r) => String(r[c] ?? '').trim() === id).length;
}

/**
 * Frisch lesen, Zeile über die Spalte ID finden. Wirft `row_missing`, auch wenn die ID doppelt
 * vorkommt: dann wüssten wir nicht, welche Zeile gemeint ist, und schreiben lieber gar nicht.
 */
async function locate(sheets: SheetsAdapter, id: string, required: string[]) {
  const values = await readTab(sheets);
  const header = requireColumns(values, ['ID', ...required], TABS.todos);
  const idx = findTodoRow(values, id);
  if (idx < 0) throw missing(id);
  if (idCount(values, header, id) > 1) {
    throw new SheetsError(
      'row_missing',
      `Die ID ${id} steht mehrfach im Tab To-dos. Bitte im Sheet eine der Zeilen umbenennen.`,
    );
  }
  return { values, header, idx, sheetRow: idx + 1 };
}

const conflict = (): SheetsError =>
  new SheetsError('conflict', 'Inzwischen im Sheet geändert. Nicht rückgängig gemacht.');

/** Wert einer Zelle der gefundenen Zeile, getrimmt. Fehlende Spalte oder Zelle: leer. */
function cellOf(values: Values, header: string[], idx: number, name: string): string {
  const c = header.indexOf(name);
  return c < 0 ? '' : String(values[idx]?.[c] ?? '').trim();
}

/** Stand der Zeile vor einer Statusänderung, aus den frisch gelesenen Werten. */
function previousOf(values: Values, header: string[], idx: number): PreviousState {
  const prev: PreviousState = {
    status: cellOf(values, header, idx, 'Status') || 'offen',
    doneOn: cellOf(values, header, idx, 'Erledigt'),
  };
  if (header.includes('Geändert')) prev.changed = cellOf(values, header, idx, 'Geändert');
  return prev;
}

/**
 * Abhaken: Status=erledigt, Erledigt=heute, Geändert=heute. Gibt den Stand davor zurück (frisch gelesen),
 * damit er sich zurückschreiben lässt. Bereits erledigte Zeilen bleiben unberührt (Ergebnis `null`).
 */
export async function completeTodo(
  sheets: SheetsAdapter,
  id: string,
  today: Date,
): Promise<PreviousState | null> {
  const { values, header, idx, sheetRow } = await locate(sheets, id, ['Status', 'Erledigt']);
  if (cellOf(values, header, idx, 'Status') === 'erledigt') return null;
  const prev = previousOf(values, header, idx);
  await writeCells(sheets, SHEET_IDS.todos, rowCells(header, sheetRow, completePatch(today)));
  return prev;
}

/** Wieder öffnen: alten Status und altes Erledigt-Datum zurückschreiben, Geändert=heute. Gibt den Stand davor zurück. */
export async function restoreTodo(
  sheets: SheetsAdapter,
  id: string,
  prev: PreviousState,
  today: Date,
): Promise<PreviousState> {
  const { values, header, idx, sheetRow } = await locate(sheets, id, ['Status', 'Erledigt']);
  const before = previousOf(values, header, idx);
  const patch = restorePatch({ status: prev.status, doneOn: prev.doneOn }, today);
  await writeCells(sheets, SHEET_IDS.todos, rowCells(header, sheetRow, patch));
  return before;
}

/**
 * Statusänderung zurücknehmen (Abhaken, Wieder öffnen). Frisch lesen; steht in `Status` nicht mehr genau
 * `expected` (was die Aktion geschrieben hat), hat inzwischen jemand anders geändert: `conflict`, nichts geschrieben.
 * Sonst Status, Erledigt und Geändert auf `prev` zurück.
 */
export async function revertStatus(
  sheets: SheetsAdapter,
  id: string,
  expected: string,
  prev: PreviousState,
  today: Date,
): Promise<void> {
  const { values, header, idx, sheetRow } = await locate(sheets, id, ['Status', 'Erledigt']);
  if ((cellOf(values, header, idx, 'Status') || 'offen') !== expected) throw conflict();
  await writeCells(sheets, SHEET_IDS.todos, rowCells(header, sheetRow, restorePatch(prev, today)));
}

/** Eine Notizänderung: Zelle `Notiz` vorher und nachher, dazu `Geändert` vorher (falls die Spalte existiert). */
export interface NoteChange {
  before: string;
  after: string;
  changed?: string;
}

/** Notiz ergänzen: „TT.MM.: Text“ unter den bestehenden Text, Geändert=heute. Gibt die Änderung zurück, bei leerem Text `null`. */
export async function addTodoNote(
  sheets: SheetsAdapter,
  id: string,
  text: string,
  today: Date,
): Promise<NoteChange | null> {
  if (!text.trim()) return null;
  const { values, header, idx, sheetRow } = await locate(sheets, id, ['Notiz']);
  const existing = values[idx]?.[header.indexOf('Notiz')] ?? '';
  const after = appendNote(existing, text, today);
  const change: NoteChange = { before: existing, after };
  if (header.includes('Geändert')) change.changed = cellOf(values, header, idx, 'Geändert');
  await writeCells(
    sheets,
    SHEET_IDS.todos,
    rowCells(header, sheetRow, { Notiz: after, Geändert: completePatch(today)['Geändert'] ?? '' }),
  );
  return change;
}

/** Notiz zurücknehmen: steht in `Notiz` noch genau der geschriebene Text, kommt der alte zurück (samt altem Geändert). */
export async function revertNote(
  sheets: SheetsAdapter,
  id: string,
  change: NoteChange,
): Promise<void> {
  const { values, header, idx, sheetRow } = await locate(sheets, id, ['Notiz']);
  if (cellOf(values, header, idx, 'Notiz') !== change.after.trim()) throw conflict();
  const patch: Record<string, string> = { Notiz: change.before };
  if (change.changed !== undefined) patch['Geändert'] = change.changed;
  await writeCells(sheets, SHEET_IDS.todos, rowCells(header, sheetRow, patch));
}

/** Was `updateTodoFields` geändert hat: je Zelle Spalte, Wert davor und danach, dazu `Geändert` davor. */
export interface FieldsChange {
  cells: { col: string; before: string; after: string }[];
  changed?: string;
}

/**
 * Mehrere Felder eines To-dos setzen, dazu `Geändert` = heute. Frisch lesen, Zeile über die ID finden.
 * `expected` sind die Werte, die die Vorschau gezeigt hat. Steht in einer Zelle inzwischen etwas
 * anderes, wird nichts geschrieben: `conflict`.
 */
export async function updateTodoFields(
  sheets: SheetsAdapter,
  id: string,
  set: Record<string, string>,
  expected: Record<string, string>,
  today: Date,
): Promise<FieldsChange> {
  const cols = Object.keys(set);
  const { values, header, idx, sheetRow } = await locate(sheets, id, cols);
  const cells = cols.map((col) => ({
    col,
    before: cellOf(values, header, idx, col),
    after: set[col] ?? '',
  }));
  const moved = cells.find((c) => !sameValue(c.before, expected[c.col] ?? ''));
  if (moved) {
    throw new SheetsError(
      'conflict',
      `„${moved.col}“ wurde inzwischen im Sheet geändert. Nicht geschrieben.`,
    );
  }
  const change: FieldsChange = { cells };
  if (header.includes('Geändert')) change.changed = cellOf(values, header, idx, 'Geändert');
  await writeCells(
    sheets,
    SHEET_IDS.todos,
    rowCells(header, sheetRow, { ...set, Geändert: completePatch(today)['Geändert'] ?? '' }),
  );
  return change;
}

/** Felder zurücknehmen: steht in jeder Zelle noch der geschriebene Wert, kommen die alten zurück. */
export async function revertTodoFields(
  sheets: SheetsAdapter,
  id: string,
  change: FieldsChange,
): Promise<void> {
  const cols = change.cells.map((c) => c.col);
  const { values, header, idx, sheetRow } = await locate(sheets, id, cols);
  if (change.cells.some((c) => !sameValue(cellOf(values, header, idx, c.col), c.after)))
    throw conflict();
  const patch: Record<string, string> = {};
  for (const c of change.cells) patch[c.col] = c.before;
  if (change.changed !== undefined) patch['Geändert'] = change.changed;
  await writeCells(sheets, SHEET_IDS.todos, rowCells(header, sheetRow, patch));
}

/**
 * Owner setzen: eine Zelle in der Spalte `Owner` (Kürzel, mehrere mit Komma). Frisch lesen, Zeile über die ID finden.
 * Fehlt die Spalte im Sheet, kommt ein klarer Fehler ohne Zellinhalte. Gibt den alten Owner zurück.
 */
export async function setOwner(
  sheets: SheetsAdapter,
  id: string,
  kuerzel: string,
): Promise<string> {
  const { values, header, idx, sheetRow } = await locate(sheets, id, []);
  if (!hasOwnerColumn(values))
    throw new SheetsError('missing_column', 'Spalte Owner fehlt im Sheet.');
  const before = cellOf(values, header, idx, 'Owner');
  await writeCells(sheets, SHEET_IDS.todos, rowCells(header, sheetRow, { Owner: kuerzel.trim() }));
  return before;
}

/** Owner zurücknehmen: steht in `Owner` noch genau `expected` (der gesetzte Wert), kommt `before` zurück. */
export async function revertOwner(
  sheets: SheetsAdapter,
  id: string,
  expected: string,
  before: string,
): Promise<void> {
  const { values, header, idx, sheetRow } = await locate(sheets, id, ['Owner']);
  if (cellOf(values, header, idx, 'Owner') !== expected.trim()) throw conflict();
  await writeCells(sheets, SHEET_IDS.todos, rowCells(header, sheetRow, { Owner: before }));
}

/**
 * Neu angelegtes To-do zurücknehmen, ohne die Zeile zu löschen: alle nicht leeren Zellen werden auf leer gesetzt
 * (die ID zuletzt). Geprüft wird, dass die ID noch eindeutig ist und `To-do` noch der angelegte Titel ist.
 * Die leere Zeile bleibt im Sheet stehen, die App überspringt sie, die nächste neue ID ist wieder diese.
 */
export async function clearCreatedTodo(
  sheets: SheetsAdapter,
  id: string,
  title: string,
): Promise<void> {
  const { values, header, idx, sheetRow } = await locate(sheets, id, ['To-do']);
  const now = cellOf(values, header, idx, 'To-do');
  const wrote = title.trim();
  if (now !== wrote && now !== safeCell(wrote)) throw conflict();
  const idCol = header.indexOf('ID');
  const row = values[idx] ?? [];
  const filled = row.flatMap((v, c) => (String(v ?? '') === '' ? [] : [c]));
  const cells: CellWrite[] = [
    ...filled.filter((c) => c !== idCol),
    ...filled.filter((c) => c === idCol),
  ].map((c) => ({ a1: a1(TABS.todos, c, sheetRow), value: '' }));
  await writeCells(sheets, SHEET_IDS.todos, cells);
}

/**
 * Neues To-do: frisch lesen, nächste ID, eine Zeile anhängen. Gibt die neue ID zurück.
 *
 * Legen zwei Personen fast gleichzeitig ein To-do an, lesen beide dieselbe höchste ID.
 * Deshalb danach noch einmal lesen: Steht die ID doppelt und ist unsere Zeile (Google meldet
 * ihre Nummer beim Anhängen) die spätere, bekommt sie die nächste freie ID.
 */
export async function createTodo(
  sheets: SheetsAdapter,
  fields: NewTodoInput,
  today: Date,
): Promise<string> {
  const errors = validateNewTodo(fields);
  const first = Object.values(errors)[0];
  if (first) throw new SheetsError('invalid', first);
  const values = await readTab(sheets);
  const header = requireColumns(values, ['ID', 'To-do'], TABS.todos);
  const id = nextTodoId(values);
  const row = safeRow(newTodoRow(header, { ...fields, ID: id }, today));
  checkCellLength(row);
  const sheetRow = await sheets.append(SHEET_IDS.todos, `${quoteTab(TABS.todos)}!A1`, row);
  if (sheetRow === null) return id;

  const after = await readTab(sheets);
  if (idCount(after, header, id) <= 1) return id;
  const ownId = String(after[sheetRow - 1]?.[header.indexOf('ID')] ?? '').trim();
  if (ownId !== id) return id; // Zeilennummer passt nicht (Sheet umsortiert): lieber nichts ändern
  // Nur die spätere Zeile weicht aus, sonst würden beide Personen ihre Zeile umbenennen.
  if (findTodoRow(after, id) + 1 === sheetRow) return id;
  const nextId = nextTodoId(after);
  await writeCells(sheets, SHEET_IDS.todos, rowCells(header, sheetRow, { ID: nextId }));
  return nextId;
}

const today = (): Date => startOfDay(new Date());

/** Ein batchGet für den Tab To-dos. Liefert Rohwerte, `parseTodos` baut das Modell. Alle 5 Minuten neu. */
export function useTodosData() {
  const sheets = useSheets();
  return useQuery({
    queryKey: TODOS_KEY,
    staleTime: STALE_MS.todos,
    refetchInterval: REFETCH.todos,
    queryFn: () => readTab(sheets),
  });
}

export interface WriteCallbacks<V, R> {
  onSuccess?: (result: R, vars: V) => void;
  onError?: (error: Error, vars: V) => void;
}

/**
 * Gemeinsamer Ablauf für Schreibaktionen: Cache sofort ändern, bei Fehler zurückrollen,
 * danach neu lesen. Der Fehler geht an den Aufrufer (`mutation.error`).
 */
function useWrite<V, R = void>(
  key: string,
  write: (sheets: SheetsAdapter, v: V, day: Date) => Promise<R>,
  optimistic: (values: Values, v: V, day: Date) => Values,
  callbacks: WriteCallbacks<V, R> = {},
) {
  const sheets = useSheets();
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ['todos', key],
    mutationFn: (v: V) => write(sheets, v, today()),
    onMutate: async (v: V) => {
      await qc.cancelQueries({ queryKey: TODOS_KEY });
      const previous = qc.getQueryData<Values>(TODOS_KEY);
      if (previous) qc.setQueryData<Values>(TODOS_KEY, optimistic(previous, v, today()));
      return { previous };
    },
    onError: (err, v, ctx) => {
      if (ctx?.previous) qc.setQueryData<Values>(TODOS_KEY, ctx.previous);
      callbacks.onError?.(err, v);
    },
    onSuccess: (result, v) => callbacks.onSuccess?.(result, v),
    onSettled: () => invalidateWhenIdle(qc, ['todos'], TODOS_KEY),
  });
}

/** Ergebnis: der Stand davor (zum Rückgängigmachen), `null` wenn das To-do schon erledigt war. */
export function useCompleteTodo(callbacks?: WriteCallbacks<{ id: string }, PreviousState | null>) {
  return useWrite<{ id: string }, PreviousState | null>(
    'complete',
    (s, v, day) => completeTodo(s, v.id, day),
    (values, v, day) => withCells(values, v.id, completePatch(day)),
    callbacks,
  );
}

/** Rückgängig und Wieder öffnen: schreibt den alten Status zurück. */
export function useRestoreTodo(
  callbacks?: WriteCallbacks<{ id: string } & PreviousState, PreviousState>,
) {
  return useWrite<{ id: string } & PreviousState, PreviousState>(
    'restore',
    (s, v, day) => restoreTodo(s, v.id, v, day),
    (values, v, day) => withCells(values, v.id, restorePatch(v, day)),
    callbacks,
  );
}

export function useUpdateTodoNote(
  callbacks?: WriteCallbacks<{ id: string; text: string }, NoteChange | null>,
) {
  return useWrite<{ id: string; text: string }, NoteChange | null>(
    'note',
    (s, v, day) => addTodoNote(s, v.id, v.text, day),
    (values, v, day) => {
      const idx = findTodoRow(values, v.id);
      const col = headerOf(values).indexOf('Notiz');
      const existing = idx >= 0 && col >= 0 ? (values[idx]?.[col] ?? '') : '';
      return withCells(values, v.id, {
        Notiz: appendNote(existing, v.text, day),
        Geändert: completePatch(day)['Geändert'] ?? '',
      });
    },
    callbacks,
  );
}

/** Ergebnis: der alte Owner (zum Rückgängigmachen). */
export function useSetOwner(callbacks?: WriteCallbacks<{ id: string; kuerzel: string }, string>) {
  return useWrite<{ id: string; kuerzel: string }, string>(
    'owner',
    (s, v) => setOwner(s, v.id, v.kuerzel),
    (values, v) => withCells(values, v.id, { Owner: v.kuerzel.trim() }),
    callbacks,
  );
}

/** Gibt es im Sheet die Spalte `Owner`? Solange nichts geladen ist: false. Die UI zeigt das Feld nur dann. */
export function useHasOwnerColumn(): boolean {
  const { data } = useTodosData();
  return hasOwnerColumn(data);
}

export function useCreateTodo(callbacks?: WriteCallbacks<NewTodoInput, string>) {
  return useWrite<NewTodoInput, string>(
    'create',
    (s, v, day) => createTodo(s, v, day),
    (values, v, day) => {
      const header = headerOf(values);
      // Vorläufige ID, bis der Server-Stand da ist (die echte ID vergibt `createTodo` beim Schreiben).
      return withAppendedRow(values, newTodoRow(header, { ...v, ID: nextTodoId(values) }, day));
    },
    callbacks,
  );
}

/** IDs der To-dos, deren Abhaken oder Notiz gerade geschrieben wird. */
export function usePendingTodoIds(): Set<string> {
  const vars = useMutationState({
    filters: { mutationKey: ['todos'], status: 'pending' },
    select: (m) => (m.state.variables as { id?: string } | undefined)?.id,
  });
  return new Set(vars.filter((v): v is string => typeof v === 'string'));
}
