/**
 * „Mit Claude verarbeiten“: schreibt die angehakten Einträge der Vorschau, mit denselben Funktionen
 * wie die Oberfläche. Jede liest ihre Zielzeile vorher frisch und findet sie über den Schlüssel.
 * Claude selbst schreibt nie etwas.
 */
import type { PreviewItem } from '@/domain/ai/preview';
import { HR_BOOL_COLS } from '@/domain/ai/plan';
import { findLectureRow } from '@/domain/talks/model';
import { appendNote } from '@/domain/todos';
import { RANGES, SHEET_IDS, TABS } from '../config';
import { SheetsError, type SheetsAdapter } from '../sheets/SheetsAdapter';
import { requireColumns } from '../sheets/table';
import { addCandidateNote, clearCandidateNote, revertCandidate, writeCandidate } from './hr';
import { clearStepLog, logStep, revertLecture, updateLecture } from './talks';
import {
  addTodoNote,
  clearCreatedTodo,
  createTodo,
  revertNote,
  revertTodoFields,
  updateTodoFields,
} from './todos';

export type Revert = () => Promise<void>;

export interface ApplyContext {
  today: Date;
  /** Name der angemeldeten Person laut Zugang (Talk-Schritte). */
  by: string;
  /** Vorname der angemeldeten Person (HR-Notizen). */
  von: string;
}

/** Werte, die die Vorschau als „bisher“ gezeigt hat: daran erkennt das Schreiben parallele Änderungen. */
function shownValues(item: PreviewItem): Record<string, string> {
  const out: Record<string, string> = {};
  for (const l of item.lines) {
    if (l.add) continue;
    out[l.col] =
      item.kind === 'hr' && HR_BOOL_COLS.includes(l.col)
        ? l.old === '✓'
          ? 'TRUE'
          : 'FALSE'
        : l.old;
  }
  return out;
}

/** Talk: Spalten ändern und die Notiz unter die vorhandenen Notizen hängen, in einem Schreibvorgang. */
async function applyTalk(
  sheets: SheetsAdapter,
  item: Extract<PreviewItem, { kind: 'talk' }>,
  today: Date,
  reverts: Revert[],
): Promise<void> {
  const [values = []] = await sheets.batchGet(SHEET_IDS.lectures, [RANGES.talks.lectures]);
  const cols = [...Object.keys(item.set), ...(item.note ? ['Notizen'] : [])];
  if (cols.length === 0) return;
  const header = requireColumns(values, cols, TABS.lectures);
  const set = { ...item.set };
  const expected = shownValues(item);
  if (item.note) {
    const row = findLectureRow(values, item.talkKey);
    if (row === null) {
      throw new SheetsError(
        'row_missing',
        `Zeile für ${item.talkKey} nicht gefunden. Neu laden und nochmal versuchen.`,
      );
    }
    const existing = String(values[row - 1]?.[header.indexOf('Notizen')] ?? '');
    set['Notizen'] = appendNote(existing, item.note, today);
    expected['Notizen'] = existing;
  }
  const change = await updateLecture(sheets, item.talkKey, set, expected);
  if (change.cells.length) reverts.push(() => revertLecture(sheets, change));
}

/** Ein Eintrag. Was schon geschrieben ist, steht in `reverts`, auch wenn ein späterer Teil fehlschlägt. */
async function applyItem(
  sheets: SheetsAdapter,
  item: PreviewItem,
  ctx: ApplyContext,
  reverts: Revert[],
): Promise<void> {
  switch (item.kind) {
    case 'todo': {
      const id = item.todoId;
      if (Object.keys(item.set).length) {
        const change = await updateTodoFields(sheets, id, item.set, shownValues(item), ctx.today);
        reverts.push(() => revertTodoFields(sheets, id, change));
      }
      const note = await addTodoNote(sheets, id, item.note, ctx.today);
      if (note) reverts.push(() => revertNote(sheets, id, note));
      return;
    }
    case 'hr': {
      const change = await writeCandidate(sheets, item.name, item.set, shownValues(item));
      if (change) reverts.push(() => revertCandidate(sheets, change));
      const written = await addCandidateNote(sheets, {
        person: item.name,
        text: item.note,
        von: ctx.von,
        today: ctx.today,
      });
      if (written) reverts.push(() => clearCandidateNote(sheets, written));
      return;
    }
    case 'talk':
      return applyTalk(sheets, item, ctx.today, reverts);
    case 'step': {
      const written = await logStep(
        sheets,
        {
          talk: item.talkKey,
          step: item.step,
          status: item.status,
          owner: item.owner,
          note: item.note,
          by: ctx.by,
        },
        ctx.today,
      );
      reverts.push(() => clearStepLog(sheets, written));
      return;
    }
    case 'new': {
      const id = await createTodo(sheets, item.fields, ctx.today);
      reverts.push(() => clearCreatedTodo(sheets, id, item.fields['To-do'] ?? ''));
    }
  }
}

export interface ApplyResult {
  /** IDs der vollständig geschriebenen Einträge. */
  done: Set<string>;
  failed: { id: string; label: string; message: string }[];
  reverts: Revert[];
}

/** Fehlertext ohne Zellinhalte: nur SheetsError-Texte sind für Menschen gedacht. */
const messageOf = (e: unknown): string =>
  e instanceof SheetsError ? e.message : 'Speichern fehlgeschlagen.';

/** Schreibt alle angehakten Einträge nacheinander. Ein Fehler hält die übrigen nicht auf. */
export async function applyItems(
  sheets: SheetsAdapter,
  items: PreviewItem[],
  ctx: ApplyContext,
): Promise<ApplyResult> {
  const result: ApplyResult = { done: new Set(), failed: [], reverts: [] };
  for (const item of items) {
    if (!item.ok) continue;
    try {
      await applyItem(sheets, item, ctx, result.reverts);
      result.done.add(item.id);
    } catch (e) {
      result.failed.push({ id: item.id, label: item.label, message: messageOf(e) });
    }
  }
  return result;
}

/**
 * Ein „Rückgängig“ für alles, was ein Übernehmen geschrieben hat, neueste Änderung zuerst.
 * Was geklappt hat, fällt aus der Liste: ein zweiter Versuch macht nur den Rest.
 */
export function revertAll(reverts: Revert[]): () => Promise<void> {
  const open = [...reverts];
  return async () => {
    const failures: Error[] = [];
    for (let i = open.length - 1; i >= 0; i--) {
      try {
        await open[i]?.();
        open.splice(i, 1);
      } catch (e) {
        failures.push(e instanceof Error ? e : new Error('Rückgängig fehlgeschlagen.'));
      }
    }
    if (failures[0]) throw failures[0];
  };
}
