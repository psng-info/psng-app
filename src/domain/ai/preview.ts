import { formatDate, parseDate } from '@/domain/dates';
import { checkEdit, type HrSet } from '@/domain/hr/edit';
import { norm, yes } from '@/domain/text';
import { checkLectureSet } from '@/domain/talks/write';
import { LEVELS, MODES, PRIOS, STATUSES, validateNewTodo, type NewTodoInput } from '@/domain/todos';
import { HR_BOOL_COLS, isCut, type AiPlan, type Rec } from './plan';

/** Ein Wert-Wechsel in der Vorschau. `old` leer = bisher nichts drin. */
export interface DiffLine {
  col: string;
  old: string;
  next: string;
  /** Wird angehängt, der bisherige Inhalt bleibt. `next` ist nur der neue Text. */
  add?: true;
}

interface Base {
  /** Stabiler Schlüssel, damit „Ergänzen/korrigieren“ abgewählte Einträge abgewählt lässt. */
  id: string;
  label: string;
  why: string;
  lines: DiffLine[];
  ok: boolean;
  /** Was nicht übernommen wird und warum, damit nichts still verloren geht. */
  skipped: string[];
  /** Etwas fehlt, geschrieben werden kann trotzdem. */
  hint?: string;
  /** Gesetzt = nicht schreibbar (Grund steht hier), Haken ist aus und gesperrt. */
  blocked?: string;
}

export type PreviewItem =
  | (Base & { kind: 'todo'; todoId: string; set: Rec; note: string })
  | (Base & { kind: 'hr'; key: string; name: string; set: HrSet; note: string })
  | (Base & { kind: 'talk'; talkKey: string; set: Rec; note: string })
  | (Base & { kind: 'new'; fields: NewTodoInput })
  | (Base & {
      kind: 'step';
      talkKey: string;
      step: string;
      status: string;
      owner: string;
      note: string;
    });

/** Wo die Vorschau den aktuellen Stand nachschlägt. */
export interface Lookup {
  todo: (id: string) => { title: string; raw: Rec } | undefined;
  person: (key: string) => { name: string; k: Rec } | undefined;
  talk: (key: string) => { raw: Rec } | undefined;
  /** Vorname oder Kürzel → Kürzel für die Spalte Owner. undefined = niemand im Team. */
  owner: (name: string) => string | undefined;
  /** Bereiche, die es im Sheet schon gibt. */
  areas: readonly string[];
}

const TODO_ENUMS: Record<string, readonly string[]> = {
  Status: STATUSES,
  Ebene: LEVELS,
  Modus: MODES,
  Prio: PRIOS,
};
const TODO_DATES = new Set(['Deadline', 'Erledigt']);

const show = (col: string, v: string): string =>
  HR_BOOL_COLS.includes(col) ? (yes(v) ? '✓' : '○') : v;

/** Nur echte Änderungen als Zeilen. Wahrheitswerte und Datumsformate werden vor dem Vergleich angeglichen. */
function diff(cur: Rec, set: Record<string, string | boolean>): DiffLine[] {
  const out: DiffLine[] = [];
  for (const [col, raw] of Object.entries(set)) {
    const next = typeof raw === 'boolean' ? (raw ? 'TRUE' : 'FALSE') : raw;
    const old = (cur[col] ?? '').trim();
    if (HR_BOOL_COLS.includes(col)) {
      if (yes(old) === yes(next)) continue;
    } else if (old === next.trim()) continue;
    else {
      const d1 = parseDate(old);
      const d2 = parseDate(next);
      if (d1 && d2 && formatDate(d1) === formatDate(d2)) continue;
    }
    out.push({ col, old: show(col, old), next: show(col, next) });
  }
  return out;
}

const NOTE_LINE = (next: string): DiffLine[] =>
  next ? [{ col: 'Notiz', old: '', next, add: true }] : [];

/**
 * Prüft jede Spalte einzeln: eine ungültige Angabe verwirft nicht den ganzen Eintrag.
 * `check` gibt den Zellwert zurück oder wirft mit einer Meldung.
 */
function review<V extends string | boolean>(
  cur: Rec,
  set: Rec,
  check: (col: string, value: string) => V,
): { lines: DiffLine[]; values: Record<string, V>; skipped: string[] } {
  const lines: DiffLine[] = [];
  const values: Record<string, V> = {};
  const skipped: string[] = [];
  for (const [col, raw] of Object.entries(set)) {
    let value: V;
    try {
      value = check(col, raw);
    } catch (e) {
      skipped.push(`${col}: ${e instanceof Error ? e.message : 'Wert nicht erlaubt.'}`);
      continue;
    }
    const [line] = diff(cur, { [col]: value });
    if (!line) continue;
    if (isCut(cur[col] ?? '')) {
      skipped.push(`${col}: enthält Links, Kontaktdaten oder langen Text. Bitte direkt ändern.`);
      continue;
    }
    lines.push(line);
    values[col] = value;
  }
  return { lines, values, skipped };
}

/** Ohne Zeilen bleibt nur der Hinweis: sichtbar, aber gesperrt. */
const state = (lines: DiffLine[], skipped: string[]) =>
  lines.length || !skipped[0] ? { ok: true } : { ok: false, blocked: skipped[0] };

/**
 * Macht aus dem Vorschlag eine Vorschau mit Haken. Unbekannte IDs/Schlüssel und Änderungen, die schon so im
 * Sheet stehen, fallen weg. Nicht erlaubte Werte stehen in `skipped`. `previous` (frühere Vorschau) hält
 * abgewählte Einträge abgewählt.
 */
export function buildPreview(
  plan: AiPlan,
  look: Lookup,
  previous: PreviewItem[] = [],
): PreviewItem[] {
  const items: PreviewItem[] = [];

  /** „Anna, Ben“ oder „Anna und Ben“ → Kürzel mit Komma, dazu wer nicht im Team ist. */
  const ownersOf = (v: string): { owner: string; unknown: string[] } => {
    const whole = look.owner(v);
    if (whole) return { owner: whole, unknown: [] };
    const known = new Set<string>();
    const unknown: string[] = [];
    for (const name of v.split(/[,;/&+]|\sund\s/).map((n) => n.trim())) {
      if (!name) continue;
      const kuerzel = look.owner(name);
      if (kuerzel) known.add(kuerzel);
      else unknown.push(name);
    }
    return { owner: [...known].join(', '), unknown };
  };
  const notInTeam = (names: string[]): string =>
    `${names.map((n) => `„${n}“`).join(', ')} ${names.length > 1 ? 'sind' : 'ist'} nicht im Team.`;
  /** Schreibweise wie im Sheet („verein“ → „Verein“), sonst fehlt das To-do im Filter. */
  const areaOf = (v: string): string => look.areas.find((a) => norm(a) === norm(v)) ?? v.trim();
  const checkTodo = (col: string, v: string): string => {
    if (col === 'Owner') {
      const { owner, unknown } = ownersOf(v);
      if (unknown.length) throw new Error(notInTeam(unknown));
      return owner;
    }
    if (col === 'Bereich') return areaOf(v);
    const allowed = TODO_ENUMS[col];
    if (allowed && !allowed.includes(v)) throw new Error(`„${v}“ ist nicht erlaubt.`);
    if (!TODO_DATES.has(col) || !v.trim()) return v;
    const d = parseDate(v);
    if (!d) throw new Error('Datum nicht lesbar.');
    return formatDate(d);
  };

  for (const c of plan.todo) {
    const t = look.todo(c.id);
    if (!t) continue;
    const { lines, values, skipped } = review(t.raw, c.set, checkTodo);
    lines.push(...NOTE_LINE(c.note));
    if (!lines.length && !skipped.length) continue;
    items.push({
      kind: 'todo',
      id: `todo:${c.id}`,
      todoId: c.id,
      label: `${c.id} ${t.title}`,
      why: c.why,
      lines,
      skipped,
      ...state(lines, skipped),
      set: values,
      note: c.note,
    });
  }

  for (const c of plan.hr) {
    const p = look.person(c.key);
    if (!p) continue;
    const { lines, values, skipped } = review<string | boolean>(
      p.k,
      c.set,
      (col, v) =>
        Object.values(checkEdit({ [col]: HR_BOOL_COLS.includes(col) ? yes(v) : v }))[0] ?? '',
    );
    lines.push(...NOTE_LINE(c.note));
    if (!lines.length && !skipped.length) continue;
    items.push({
      kind: 'hr',
      id: `hr:${c.key}`,
      key: c.key,
      name: p.name,
      label: p.name,
      why: c.why,
      lines,
      skipped,
      ...state(lines, skipped),
      set: values,
      note: c.note,
    });
  }

  for (const c of plan.talk) {
    const t = look.talk(c.key);
    if (!t) continue;
    const { lines, values, skipped } = review(
      t.raw,
      c.set,
      (col, v) => checkLectureSet({ [col]: v })[col] ?? '',
    );
    lines.push(...NOTE_LINE(c.note));
    if (!lines.length && !skipped.length) continue;
    items.push({
      kind: 'talk',
      id: `talk:${c.key}`,
      talkKey: c.key,
      label: c.key,
      why: c.why,
      lines,
      skipped,
      ...state(lines, skipped),
      set: values,
      note: c.note,
    });
  }

  for (const c of plan.steps) {
    if (!look.talk(c.key)) continue;
    const lines: DiffLine[] = [];
    if (c.status) lines.push({ col: 'Status', old: '', next: c.status });
    if (c.owner) lines.push({ col: 'Owner', old: '', next: c.owner });
    if (c.note) lines.push({ col: 'Notiz', old: '', next: c.note });
    items.push({
      kind: 'step',
      id: `step:${c.key}|${c.step}`,
      talkKey: c.key,
      step: c.step,
      status: c.status,
      owner: c.owner,
      note: c.note,
      label: `${c.key} · ${c.step}`,
      why: c.why,
      lines,
      skipped: [],
      ok: true,
    });
  }

  for (const c of plan.new) {
    const skipped: string[] = [];
    const fields: Rec = { ...c.set };
    if (fields['Owner']) {
      const { owner, unknown } = ownersOf(fields['Owner']);
      if (owner) fields['Owner'] = owner;
      else delete fields['Owner'];
      if (unknown.length) skipped.push(`Owner: ${notInTeam(unknown)}`);
    }
    if (fields['Bereich']?.trim()) fields['Bereich'] = areaOf(fields['Bereich']);
    const errs = Object.values(validateNewTodo(fields as NewTodoInput));
    const lines = Object.entries(fields)
      .filter(([, v]) => v.trim())
      .map(([col, next]) => ({ col, old: '', next }));
    const item: PreviewItem = {
      kind: 'new',
      id: `new:${norm(c.set['To-do'] ?? '')}`,
      label: c.set['To-do'] ?? '',
      why: c.why,
      lines,
      skipped,
      ok: errs.length === 0,
      fields,
      ...(fields['Bereich']
        ? {}
        : { hint: 'Bereich fehlt. So taucht das To-do in keinem Bereich auf.' }),
      ...(errs[0] ? { blocked: errs[0] } : {}),
    };
    items.push(item);
  }

  const off = new Set(previous.filter((p) => !p.ok && !p.blocked).map((p) => p.id));
  return items.map((i) => (off.has(i.id) ? { ...i, ok: false } : i));
}
