import { parseDate } from '@/domain/dates';
import { headerOf, rowsOf, type Values } from '@/domain/rows';
import { cell } from '@/domain/talks/steps';
import { norm } from '@/domain/text';
import { LANES, TIMELINE_STATUS } from './types';
import type { ParsedTimeline, TimelineItem } from './types';

const COLUMNS = [
  'ID',
  'Start',
  'Ende',
  'Genauigkeit',
  'Titel',
  'Zeile',
  'Status',
  'Größe',
  'Quelle',
  'Link',
  'Notiz',
  'Weg',
];

/** Größe 1 bis 3, leer oder ungültig zählt als 1. */
function sizeOf(value: string): TimelineItem['size'] {
  const n = Math.round(Number(value.replace(',', '.')));
  if (!Number.isFinite(n) || n <= 1) return 1;
  return n >= 3 ? 3 : 2;
}

/** Liest den Tab Timeline. Fehlerhafte Zeilen landen in `issues`, ohne Zellinhalte im Text. */
export function parseTimeline(values: Values | null | undefined): ParsedTimeline {
  const result: ParsedTimeline = { items: [], issues: [] };
  if (!values) return result;
  const head = headerOf(values);
  for (const row of rowsOf(values)) {
    // Zeilen ohne Inhalt in den bekannten Spalten (z. B. nur Ankreuzfelder) zählen als leer.
    if (!COLUMNS.some((c) => head.includes(c) && cell(row, c))) continue;

    const id = cell(row, 'ID') || `Zeile ${row._row}`;
    const title = cell(row, 'Titel');
    const start = parseDate(cell(row, 'Start'));
    const endText = cell(row, 'Ende');
    const end = parseDate(endText);
    // „Lectures“ kommt nur aus dem Lecture-Sheet und gilt hier als unbekannt.
    const lane = LANES.find((l) => l !== 'Lectures' && norm(l) === norm(cell(row, 'Zeile')));
    const status = TIMELINE_STATUS.find((s) => norm(s) === norm(cell(row, 'Status')));

    const problems: string[] = [];
    if (!title) problems.push('Titel fehlt');
    if (!start) problems.push('Start fehlt oder ist ungültig');
    if (endText && !end) problems.push('Ende ist ungültig');
    if (start && end && end < start) problems.push('Ende liegt vor Start');
    if (!lane) problems.push('Zeile ist unbekannt');
    if (!status) problems.push('Status ist unbekannt');

    if (problems.length || !start || !lane || !status) {
      result.issues.push({ row: row._row, id, problem: problems.join(', ') });
      continue;
    }

    const link = cell(row, 'Link');
    result.items.push({
      id,
      lane,
      start,
      end,
      precision: norm(cell(row, 'Genauigkeit')) === 'monat' ? 'Monat' : 'Tag',
      title,
      status,
      size: sizeOf(cell(row, 'Größe')),
      source: cell(row, 'Quelle'),
      link: /^https?:\/\//i.test(link) ? link : '',
      note: cell(row, 'Notiz'),
      isTalk: false,
      isBpsa: false,
      path: cell(row, 'Weg'),
    });
  }
  return result;
}
