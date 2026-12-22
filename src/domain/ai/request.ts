import { formatDate } from '@/domain/dates';
import type { Person } from '@/domain/hr';
import type { Person as Member } from '@/domain/people';
import { cell } from '@/domain/talks/steps';
import type { Talk } from '@/domain/talks/types';
import { norm } from '@/domain/text';
import type { Todo } from '@/domain/todos';
import { type AiMode, type AiPlan, type AiRequest, CONTEXT_COLS, LIMITS, pickCols } from './plan';
import type { Queue } from './queue';

export interface RequestData {
  todos: Todo[];
  /** Nur mit Rolle hr befüllen. */
  people: Person[];
  talks: Talk[];
  /** Kernteam aus dem Tab Zugang. Es gehen nur Vornamen mit. */
  team: Member[];
}

/** So heißt jemand gegenüber Claude: Vorname, bei zwei gleichen das Kürzel. */
function teamNames(team: Member[]): string[] {
  const first = (p: Member): string => p.aliases[0] ?? p.name;
  return team.map((p) =>
    team.some((o) => o !== p && norm(first(o)) === norm(first(p))) ? p.kuerzel : first(p),
  );
}

/** Schritt-Stand eines Talks als eine Zeile Text, z. B. „Anfrage: erledigt (Polina); Zusage: offen“. */
function stepsText(t: Talk): string {
  return t.steps
    .filter((s) => s.status !== 'na')
    .map((s) => `${s.def.key}: ${s.status}${s.owner ? ` (${s.owner})` : ''}`)
    .join('; ');
}

/** Schlüssel der Personen in einem Plan umschreiben. Unbekannte fallen weg. */
const mapPeople = (plan: AiPlan, keyOf: (key: string) => string | undefined): AiPlan => ({
  ...plan,
  hr: plan.hr.flatMap((c) => {
    const key = keyOf(c.key);
    return key ? [{ ...c, key }] : [];
  }),
});

export interface BuiltRequest {
  request: AiRequest;
  /** Ersetzt in der Antwort die Decknamen (P1, P2 …) wieder durch die echten Schlüssel. */
  restore: (plan: AiPlan) => AiPlan;
}

/**
 * Baut die Anfrage aus Warteschlange und geladenen Daten. Hier gehen nur Spalten mit,
 * die Claude ändern darf oder zum Zuordnen braucht. Von Personen nur Schlüssel, Vorname und Pipeline-Felder
 * (kein Nachname, keine Kontaktdaten). Der echte Schlüssel enthält den vollen Namen, darum gehen Decknamen raus.
 * Bestehende HR-Notizen gehen nicht mit. `sanitizeRequest` auf dem Server filtert noch einmal.
 */
export function buildRequest(
  q: Queue,
  data: RequestData,
  opts: {
    mode: AiMode;
    today: Date;
    extra?: string[];
    previous?: AiPlan | null;
    wantReply?: boolean;
  },
): BuiltRequest {
  const todoById = new Map(data.todos.map((t) => [t.id, t]));
  const personByKey = new Map(data.people.map((p) => [p.key, p]));
  const talkByKey = new Map(data.talks.map((t) => [t.key, t]));
  const queued = (m: Record<string, string>) => Object.entries(m);

  const todoNotes = queued(q.todos).filter(([id]) => todoById.has(id));
  const peopleNotes = queued(q.people).filter(([k]) => personByKey.has(k));
  const talkNotes = queued(q.talks).filter(([k]) => talkByKey.has(k));
  const queuedTodoIds = new Set(todoNotes.map(([id]) => id));
  const queuedPeopleKeys = new Set(peopleNotes.map(([k]) => k));
  const queuedTalkKeys = new Set(talkNotes.map(([k]) => k));
  const hasFree = q.free.length > 0;

  const openPeopleSource = hasFree
    ? data.people
        .filter((p) => p.editable && p.active && !queuedPeopleKeys.has(p.key))
        .slice(0, LIMITS.openPeople)
    : [];

  const alias = new Map<string, string>();
  let nextAlias = 1;
  for (const [key] of peopleNotes) alias.set(key, `P${nextAlias++}`);
  for (const p of openPeopleSource) alias.set(p.key, `P${nextAlias++}`);
  const real = new Map([...alias].map(([key, a]) => [a, key]));

  const request: AiRequest = {
    mode: opts.mode,
    today: formatDate(opts.today),
    todos: todoNotes.map(([id, note]) => ({ id, note })),
    people: peopleNotes.map(([key, note]) => ({ key: alias.get(key) ?? '', note })),
    talks: talkNotes.map(([key, note]) => ({ key, note })),
    free: q.free,
    extra: opts.extra ?? [],
    wantReply: Boolean(opts.wantReply),
    previous: opts.previous ? mapPeople(opts.previous, (k) => alias.get(k)) : null,
    context: {
      todos: todoNotes.flatMap(([id]) => {
        const t = todoById.get(id);
        return t ? [pickCols({ ...t.raw, ID: t.id }, CONTEXT_COLS.todos)] : [];
      }),
      openTodos: data.todos
        .filter((t) => !t.isDone && !queuedTodoIds.has(t.id))
        .map((t) => pickCols({ ...t.raw, ID: t.id }, CONTEXT_COLS.openTodos)),
      people: peopleNotes.flatMap(([key]) => {
        const p = personByKey.get(key);
        return p
          ? [
              pickCols(
                {
                  ...p.k,
                  key: alias.get(key) ?? '',
                  Vorname: p.k['Vorname'] ?? p.name.split(' ')[0],
                },
                CONTEXT_COLS.people,
              ),
            ]
          : [];
      }),
      openPeople: openPeopleSource.map((p) =>
        pickCols(
          {
            ...p.k,
            key: alias.get(p.key) ?? '',
            Vorname: p.k['Vorname'] ?? p.name.split(' ')[0],
          },
          CONTEXT_COLS.openPeople,
        ),
      ),
      talks: talkNotes.flatMap(([key]) => {
        const t = talkByKey.get(key);
        return t
          ? [
              pickCols(
                { ...t.raw, key, Titel: t.title || cell(t.raw, 'Titel'), Schritte: stepsText(t) },
                CONTEXT_COLS.talks,
              ),
            ]
          : [];
      }),
      openTalks: hasFree
        ? data.talks
            .filter(
              (t) => !queuedTalkKeys.has(t.key) && t.status.trim().toLowerCase() !== 'abgesagt',
            )
            .slice(0, LIMITS.openTalks)
            .map((t) =>
              pickCols(
                { ...t.raw, key: t.key, Titel: t.title || cell(t.raw, 'Titel') },
                CONTEXT_COLS.openTalks,
              ),
            )
        : [],
      ziele: [...new Set(data.todos.map((t) => t.goal).filter(Boolean))],
      bereiche: [...new Set(data.todos.map((t) => t.area).filter(Boolean))],
      team: teamNames(data.team),
    },
  };
  return { request, restore: (plan) => mapPeople(plan, (a) => real.get(a)) };
}
