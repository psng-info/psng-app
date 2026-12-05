import { daysFrom, parseDate } from '@/domain/dates';
import type { Person } from '@/domain/people';
import { rowsOf, type Values } from '@/domain/rows';
import type { Todo, TodoSource } from './types';

/** Namen aus einer Zelle: Klammern weg, getrennt an Komma und „und“. */
export function splitPeople(cell: string | null | undefined): string[] {
  return String(cell ?? '')
    .replace(/\([^)]*\)/g, '')
    .split(/,| und /)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Modi, in denen ein PSNG-To-do ohne Owner und ohne Delegierte bei der Koordination liegt (Übergangsregel). */
export const KOORDINATION_MODES: ReadonlySet<string> = new Set([
  'selbst',
  'koordinieren',
  'entscheiden',
]);

/**
 * Anzeige der Verantwortlichen: Owner-Kürzel (mit `people` zu Namen aufgelöst, sonst das Kürzel),
 * sonst „Delegiert an“, sonst (Übergangsregel, nur PSNG, Modus selbst, koordinieren oder entscheiden)
 * die Koordination. Sonst leer = „Ohne Owner“. „Wartet auf“ zählt nicht.
 */
export function ownersOf(
  fields: { owner: string; delegatedTo: string; mode: string; source: TodoSource },
  koordination: readonly string[] = [],
  people: readonly Person[] = [],
): string[] {
  const tokens = tokensOf(fields.owner);
  if (tokens.length) {
    const nameOf = (t: string): string =>
      people.find((p) => p.kuerzel.toLowerCase() === t.toLowerCase())?.name ?? t;
    return [...new Set(tokens.map(nameOf))];
  }
  const d = splitPeople(fields.delegatedTo);
  if (d.length) return [...new Set(d)];
  if (fields.source === 'psng' && KOORDINATION_MODES.has(fields.mode.trim().toLowerCase())) {
    return [...new Set(koordination)];
  }
  return [];
}

/** Tokens einer Zelle, getrennt an Komma, Semikolon, Leerraum und Schrägstrich. */
export function tokensOf(cell: string | null | undefined): string[] {
  return String(cell ?? '')
    .split(/[\s,;/]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export interface ParseOptions {
  /** Aus welchem Sheet die Werte stammen. Standard: psng. */
  source?: TodoSource;
  /** Namen der Personen mit Rolle koordination (Anzeige, wenn weder Owner noch Delegierte eingetragen sind). */
  koordination?: readonly string[];
  /** Team aus dem Tab Zugang: löst Owner-Kürzel zu Namen auf. Ohne Team bleibt das Kürzel. */
  people?: readonly Person[];
}

const CLOSED = new Set(['erledigt', 'verworfen', 'geparkt']);

/** Rohwerte des Tabs To-dos → To-dos. Zeilen ohne ID und ohne Text fallen weg. */
export function parseTodos(
  values: Values | null | undefined,
  today: Date,
  opts: ParseOptions = {},
): Todo[] {
  const source: TodoSource = opts.source ?? 'psng';
  const koordination = opts.koordination ?? [];
  const people = opts.people ?? [];
  return rowsOf(values)
    .filter((r) => r['ID'] || r['To-do'])
    .map((r): Todo => {
      const status = r['Status'] || 'offen';
      const deadline = parseDate(r['Deadline']);
      const dd = deadline ? daysFrom(deadline, today) : null;
      const isDone = CLOSED.has(status);
      const touched =
        [r['Geändert'], r['Erledigt'], r['Erfasst']]
          .map((v) => parseDate(v))
          .filter((d): d is Date => d !== null)
          .sort((a, b) => b.getTime() - a.getTime())[0] ?? null;
      // Optionale Spalten Owner, Kontext, Verknüpft: fehlen sie oder ist die Zeile gekürzt, sind sie leer.
      const owner = r['Owner'] ?? '';
      const delegatedTo = r['Delegiert an'] ?? '';
      const mode = r['Modus'] ?? '';
      return {
        id: r['ID'] ?? '',
        source,
        owner,
        context: r['Kontext'] ?? '',
        linked: tokensOf(r['Verknüpft']).map((x) => x.toUpperCase()),
        title: r['To-do'] ?? '',
        status,
        level: r['Ebene'] ?? '',
        mode,
        goal: r['Ziel'] ?? '',
        area: r['Bereich'] ?? '',
        prio: r['Prio'] ?? '',
        deadline,
        dd,
        waitingFor: r['Wartet auf'] ?? '',
        delegatedTo,
        nextStep: r['Nächster Schritt'] ?? '',
        quelle: r['Quelle'] ?? '',
        link: r['Link'] ?? '',
        created: r['Erfasst'] ?? '',
        doneOn: r['Erledigt'] ?? '',
        note: r['Notiz'] ?? '',
        changed: r['Geändert'] ?? '',
        isDone,
        late: !isDone && dd !== null && dd < 0,
        week: !isDone && dd !== null && dd >= 0 && dd <= 7,
        waiting: !isDone && (status === 'wartet' || !!r['Wartet auf']),
        touched,
        owners: ownersOf({ owner, delegatedTo, mode, source }, koordination, people),
        row: r._row,
        raw: r,
      };
    });
}
