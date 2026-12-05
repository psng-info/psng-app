import { describe, expect, it } from 'vitest';
import {
  EMPTY_REPORT,
  formatTimestamp,
  missingReportColumns,
  reportRow,
  validateReport,
} from './report';
import { FORM_REPORT_HEADERS } from './test-helpers';

const NOW = new Date(2026, 11, 4, 9, 5, 7);
const KEY = '03.12.2026 · Anna Beispiel';
const col = (row: string[], prefix: string): string =>
  row[FORM_REPORT_HEADERS.findIndex((h) => h.startsWith(prefix))] ?? 'FEHLT';

describe('formatTimestamp', () => {
  it('TT.MM.JJJJ HH:MM:SS mit führenden Nullen', () => {
    expect(formatTimestamp(NOW)).toBe('04.12.2026 09:05:07');
  });
});

describe('validateReport', () => {
  it('leer ist gültig', () => {
    expect(validateReport(EMPTY_REPORT)).toEqual({});
  });
  it('Zahlen: ganze Zahlen ab 0', () => {
    expect(validateReport({ ...EMPTY_REPORT, onsite: '0', online: ' 12 ' })).toEqual({});
    for (const bad of ['-1', '1,5', 'zwölf', '1e3']) {
      expect(validateReport({ ...EMPTY_REPORT, onsite: bad }).onsite).toBeTruthy();
    }
  });
  it('Ja/Nein: nur diese Werte', () => {
    expect(validateReport({ ...EMPTY_REPORT, recording: 'Ja', endorsement: 'Nein' })).toEqual({});
    expect(validateReport({ ...EMPTY_REPORT, recording: 'vielleicht' }).recording).toBeTruthy();
  });
});

describe('reportRow', () => {
  const input = {
    ...EMPTY_REPORT,
    onsite: ' 13 ',
    online: '48',
    good: '  gut besucht  ',
    recording: 'Ja',
    interested: 'Beispiel Person, beispiel@example.org',
  };
  const row = reportRow(FORM_REPORT_HEADERS, input, KEY, ' Polina ', NOW);

  it('Zeile in Kopfzeilen-Reihenfolge, gleiche Länge', () => {
    expect(row).toHaveLength(FORM_REPORT_HEADERS.length);
    expect(col(row, 'Zeitstempel')).toBe('04.12.2026 09:05:07');
    expect(col(row, 'Lecture')).toBe(KEY);
    expect(col(row, 'Ausgefüllt von')).toBe('Polina');
    expect(col(row, 'Teilnehmende vor Ort')).toBe('13');
    expect(col(row, 'Teilnehmende online')).toBe('48');
    expect(col(row, 'Was lief gut?')).toBe('gut besucht');
    expect(col(row, 'Aufnahme vorhanden?')).toBe('Ja');
    expect(col(row, 'Neue Interessierte')).toBe('Beispiel Person, beispiel@example.org');
  });
  it('„Falls nicht in der Liste“ und leere Felder bleiben leer', () => {
    expect(col(row, 'Falls nicht in der Liste: Datum')).toBe('');
    expect(col(row, 'Falls nicht in der Liste: Speaker')).toBe('');
    expect(col(row, 'Sonstige Notizen')).toBe('');
  });
  it('andere Reihenfolge und unbekannte Spalten', () => {
    const r = reportRow(['Ausgefüllt von', 'Unbekannt', 'Lecture'], EMPTY_REPORT, KEY, 'Mo', NOW);
    expect(r).toEqual(['Mo', '', KEY]);
  });
  it('wirft bei ungültiger Eingabe, ohne den Wert zu nennen', () => {
    expect(() =>
      reportRow(FORM_REPORT_HEADERS, { ...EMPTY_REPORT, onsite: 'abc' }, KEY, 'Mo', NOW),
    ).toThrow(/ganze Zahl/);
  });
});

describe('missingReportColumns', () => {
  it('vollständig: nichts fehlt', () => {
    expect(missingReportColumns(FORM_REPORT_HEADERS)).toEqual([]);
  });
  it('nennt fehlende Spalten', () => {
    expect(missingReportColumns(['Lecture', 'Zeitstempel'])).toContain('Was lief gut?');
  });
});
