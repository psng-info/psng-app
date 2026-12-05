import { formatDate } from '@/domain/dates';

/** Eingaben des Talk-Berichts. Alles Text, Prüfung und Trimmen passieren in `checkReport`. */
export interface ReportInput {
  onsite: string;
  online: string;
  good: string;
  bad: string;
  recording: string;
  endorsement: string;
  recommendations: string;
  interested: string;
  notes: string;
}

export const EMPTY_REPORT: ReportInput = {
  onsite: '',
  online: '',
  good: '',
  bad: '',
  recording: '',
  endorsement: '',
  recommendations: '',
  interested: '',
  notes: '',
};

export const YES_NO = ['Ja', 'Nein'] as const;

export type ReportErrors = Partial<Record<keyof ReportInput, string>>;

/** Fehlertexte je Feld, leer wenn alles passt. Zahlen: ganze Zahl ab 0 oder leer. Ja/Nein: nur diese Werte oder leer. */
export function validateReport(input: ReportInput): ReportErrors {
  const errors: ReportErrors = {};
  for (const k of ['onsite', 'online'] as const) {
    const v = input[k].trim();
    if (v && !/^\d+$/.test(v)) errors[k] = 'Bitte eine ganze Zahl ab 0 eintragen.';
  }
  for (const k of ['recording', 'endorsement'] as const) {
    const v = input[k].trim();
    if (v && !(YES_NO as readonly string[]).includes(v)) errors[k] = 'Bitte Ja oder Nein wählen.';
  }
  return errors;
}

/** Wie Google Forms auf Deutsch: `TT.MM.JJJJ HH:MM:SS`. */
export function formatTimestamp(d: Date): string {
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${formatDate(d)} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

/**
 * Welcher Wert in welche Spalte kommt. Die Spalten werden über den Anfang des Kopfzeilen-Namens gefunden,
 * weil die Formular-Überschriften lang sind. „Falls nicht in der Liste“ bleibt leer.
 */
const COLUMNS: { prefix: string; exact?: boolean; value: (c: Cells) => string }[] = [
  { prefix: 'Zeitstempel', value: (c) => c.stamp },
  { prefix: 'Lecture', exact: true, value: (c) => c.talk },
  { prefix: 'Ausgefüllt von', value: (c) => c.by },
  { prefix: 'Teilnehmende vor Ort', value: (c) => c.input.onsite },
  { prefix: 'Teilnehmende online', value: (c) => c.input.online },
  { prefix: 'Was lief gut?', value: (c) => c.input.good },
  { prefix: 'Was lief schlecht', value: (c) => c.input.bad },
  { prefix: 'Aufnahme vorhanden?', value: (c) => c.input.recording },
  { prefix: 'Endorsement und Empfehlungen', value: (c) => c.input.endorsement },
  { prefix: 'Speaker-Empfehlungen', value: (c) => c.input.recommendations },
  { prefix: 'Neue Interessierte', value: (c) => c.input.interested },
  { prefix: 'Sonstige Notizen', value: (c) => c.input.notes },
];

interface Cells {
  stamp: string;
  talk: string;
  by: string;
  input: ReportInput;
}

/**
 * Neue Zeile für Talk-Berichte in der Reihenfolge der Kopfzeile. Unbekannte Spalten bleiben leer.
 * Wirft bei ungültigen Eingaben. Das Absichern gegen Formeln (= + - @) macht die Schreibschicht.
 */
export function reportRow(
  header: string[],
  input: ReportInput,
  talk: string,
  by: string,
  now: Date,
): string[] {
  const first = Object.values(validateReport(input))[0];
  if (first) throw new Error(first);
  const t = (v: string): string => v.trim();
  const clean: ReportInput = {
    onsite: t(input.onsite),
    online: t(input.online),
    good: t(input.good),
    bad: t(input.bad),
    recording: t(input.recording),
    endorsement: t(input.endorsement),
    recommendations: t(input.recommendations),
    interested: t(input.interested),
    notes: t(input.notes),
  };
  const cells: Cells = { stamp: formatTimestamp(now), talk, by: t(by), input: clean };
  return header.map((h) => {
    const c = COLUMNS.find((x) => (x.exact ? h === x.prefix : h.startsWith(x.prefix)));
    return c ? c.value(cells) : '';
  });
}

/** Ob die Kopfzeile alle Spalten hat, die der Bericht schreibt (Prüfung vor dem Schreiben). */
export function missingReportColumns(header: string[]): string[] {
  return COLUMNS.filter(
    (x) => !header.some((h) => (x.exact ? h === x.prefix : h.startsWith(x.prefix))),
  ).map((x) => x.prefix);
}
