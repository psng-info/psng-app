import { formatTimestamp } from '@/domain/talks/report';

/** Eingaben des Feedback-Formulars. Bewertung ist `''` oder `'1'` bis `'5'`. */
export interface FeedbackInput {
  name: string;
  rating: string;
  helps: string;
  lacks: string;
  idea: string;
}

export const EMPTY_FEEDBACK: FeedbackInput = {
  name: '',
  rating: '',
  helps: '',
  lacks: '',
  idea: '',
};

export const RATINGS = [
  { value: '1', label: 'Schwierig' },
  { value: '2', label: 'Mühsam' },
  { value: '3', label: 'Geht so' },
  { value: '4', label: 'Gut' },
  { value: '5', label: 'Sehr gut' },
] as const;

export type FeedbackErrors = Partial<Record<keyof FeedbackInput | 'form', string>>;

/** Name ist Pflicht, mindestens eines der drei Textfelder muss gefüllt sein, Bewertung nur 1 bis 5 oder leer. */
export function validateFeedback(input: FeedbackInput): FeedbackErrors {
  const errors: FeedbackErrors = {};
  if (!input.name.trim()) errors.name = 'Bitte einen Namen eintragen.';
  if (input.rating && !RATINGS.some((r) => r.value === input.rating)) {
    errors.rating = 'Bitte eine Bewertung von 1 bis 5 wählen.';
  }
  if (!input.helps.trim() && !input.lacks.trim() && !input.idea.trim()) {
    errors.form = 'Bitte mindestens eines der drei Textfelder ausfüllen.';
  }
  return errors;
}

interface Cells {
  stamp: string;
  email: string;
  view: string;
  input: FeedbackInput;
}

/** Spalte im Tab Feedback, gefunden über den Anfang des Kopfzeilen-Namens. */
const COLUMNS: { name: string; value: (c: Cells) => string }[] = [
  { name: 'Zeitstempel', value: (c) => c.stamp },
  { name: 'Name', value: (c) => c.input.name },
  { name: 'E-Mail', value: (c) => c.email },
  { name: 'Bewertung', value: (c) => c.input.rating },
  { name: 'Was hilft', value: (c) => c.input.helps },
  { name: 'Was stört oder fehlt', value: (c) => c.input.lacks },
  { name: 'Idee', value: (c) => c.input.idea },
  { name: 'Ansicht', value: (c) => c.view },
];

const matches = (header: string, name: string): boolean => header.trim().startsWith(name);

/** Neue Zeile für den Tab Feedback in der Reihenfolge der Kopfzeile. Wirft bei ungültigen Eingaben. */
export function feedbackRow(
  header: string[],
  input: FeedbackInput,
  email: string,
  view: string,
  now: Date,
): string[] {
  const first = Object.values(validateFeedback(input))[0];
  if (first) throw new Error(first);
  const clean: FeedbackInput = {
    name: input.name.trim(),
    rating: input.rating,
    helps: input.helps.trim(),
    lacks: input.lacks.trim(),
    idea: input.idea.trim(),
  };
  const cells: Cells = { stamp: formatTimestamp(now), email: email.trim(), view, input: clean };
  return header.map((h) => {
    const c = COLUMNS.find((x) => matches(h, x.name));
    return c ? c.value(cells) : '';
  });
}

/** Spalten, die in der Kopfzeile fehlen (Prüfung vor dem Schreiben). */
export function missingFeedbackColumns(header: string[]): string[] {
  return COLUMNS.filter((x) => !header.some((h) => matches(h, x.name))).map((x) => x.name);
}

/** Aktuelle Ansicht für die Spalte „Ansicht“: nur Bereich, nie Talk-Schlüssel oder To-do-IDs. */
export function viewLabel(hash: string): string {
  const [, first, second] = hash.replace(/^#/, '').split('/');
  if (first === 'todos') return second === 'alle' ? 'todos/alle' : 'todos';
  return first && ['talks', 'kandidaten', 'bpsa', 'einstellungen', 'hilfe'].includes(first)
    ? first
    : 'todos';
}

// --- Einladung -------------------------------------------------------------

export const INVITE_AFTER_SESSIONS = 3;
export const LATER_SESSIONS = 3;
export const QUIET_DAYS = 30;
const DAY_MS = 86_400_000;

/** Gemerkter Zustand pro Gerät. Keine Personendaten. */
export interface InviteState {
  /** Zahl der bisherigen Sitzungen (einmal pro Browser-Sitzung gezählt). */
  sessions: number;
  /** Ab dieser Sitzungszahl erscheint die Einladung (wieder). */
  nextAt: number;
  /** „Nicht mehr fragen“. */
  never: boolean;
  /** Bis zu diesem Zeitpunkt (ms) keine Einladung, gesetzt nach abgeschicktem Feedback. */
  quietUntil: number;
}

export const INITIAL_INVITE: InviteState = {
  sessions: 0,
  nextAt: INVITE_AFTER_SESSIONS,
  never: false,
  quietUntil: 0,
};

/** Soll der Streifen jetzt erscheinen? Nicht für `admin`, nicht gleichzeitig mit dem Intro-Streifen. */
export function shouldInvite(
  s: InviteState,
  o: { now: number; isAdmin: boolean; introVisible: boolean },
): boolean {
  return (
    !o.isAdmin && !o.introVisible && !s.never && o.now >= s.quietUntil && s.sessions >= s.nextAt
  );
}

export const inviteLater = (s: InviteState): InviteState => ({
  ...s,
  nextAt: s.sessions + LATER_SESSIONS,
});
export const inviteNever = (s: InviteState): InviteState => ({ ...s, never: true });
export const inviteSent = (s: InviteState, now: number): InviteState => ({
  ...s,
  nextAt: s.sessions + LATER_SESSIONS,
  quietUntil: now + QUIET_DAYS * DAY_MS,
});
export const inviteNewSession = (s: InviteState): InviteState => ({
  ...s,
  sessions: s.sessions + 1,
});

/** Liest den Zustand aus gespeichertem Text. Alles Ungültige gilt als Anfangszustand. */
export function parseInvite(raw: string | null): InviteState {
  if (!raw) return INITIAL_INVITE;
  try {
    const v: unknown = JSON.parse(raw);
    if (typeof v !== 'object' || v === null) return INITIAL_INVITE;
    const o = v as Record<string, unknown>;
    const num = (x: unknown, d: number): number =>
      typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : d;
    return {
      sessions: num(o.sessions, 0),
      nextAt: num(o.nextAt, INVITE_AFTER_SESSIONS),
      never: o.never === true,
      quietUntil: num(o.quietUntil, 0),
    };
  } catch {
    return INITIAL_INVITE;
  }
}
