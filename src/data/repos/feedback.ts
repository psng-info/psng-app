import { useMutation } from '@tanstack/react-query';
import {
  feedbackRow,
  missingFeedbackColumns,
  validateFeedback,
  type FeedbackInput,
} from '@/domain/feedback';
import { headerOf } from '@/domain/rows';
import { useSheets } from '../AdapterContext';
import { RANGES, SHEET_IDS, TABS } from '../config';
import { safeRow } from '../sheets/cellValue';
import { checkCellLength } from '../sheets/write';
import { SheetsError, type SheetsAdapter } from '../sheets/SheetsAdapter';
import { quoteTab } from '../sheets/table';
import type { WriteCallbacks } from './todos';

export interface FeedbackEntry {
  input: FeedbackInput;
  /** Angemeldete E-Mail, wird automatisch eingetragen. */
  email: string;
  /** Bereich der App, aus dem das Feedback kommt (`viewLabel`). */
  view: string;
}

/** Feedback als neue Zeile im Tab Feedback (Kopfzeile frisch gelesen, Reihenfolge nach Kopfzeile). */
export async function createFeedback(
  sheets: SheetsAdapter,
  entry: FeedbackEntry,
  now: Date,
): Promise<void> {
  const first = Object.values(validateFeedback(entry.input))[0];
  if (first) throw new SheetsError('invalid', first);
  const [values] = await sheets.batchGet(SHEET_IDS.feedback, [RANGES.feedback]);
  const header = headerOf(values ?? []);
  const missing = missingFeedbackColumns(header);
  if (missing.length > 0) {
    throw new SheetsError(
      'missing_column',
      `Spalte „${missing[0]}“ fehlt im Tab ${TABS.feedback}.`,
    );
  }
  const row = safeRow(feedbackRow(header, entry.input, entry.email, entry.view, now));
  checkCellLength(row);
  await sheets.append(SHEET_IDS.feedback, `${quoteTab(TABS.feedback)}!A1`, row);
}

export function useCreateFeedback(callbacks: WriteCallbacks<FeedbackEntry, void> = {}) {
  const sheets = useSheets();
  return useMutation({
    mutationKey: ['feedback'],
    mutationFn: (v: FeedbackEntry) => createFeedback(sheets, v, new Date()),
    onError: (err, v) => callbacks.onError?.(err, v),
    onSuccess: (r, v) => callbacks.onSuccess?.(r, v),
  });
}
