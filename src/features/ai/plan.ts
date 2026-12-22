import type { TalksData } from '@/data/repos/talks';
import { requestPlan } from '@/data/ai';
import { withDefaultOwner } from '@/domain/ai/apply';
import type { AiPlan } from '@/domain/ai/plan';
import { buildPreview, type Lookup, type PreviewItem } from '@/domain/ai/preview';
import type { Queue } from '@/domain/ai/queue';
import { buildRequest } from '@/domain/ai/request';
import { formatShort } from '@/domain/dates';
import { buildPeople, type HrRaw } from '@/domain/hr';
import type { Person } from '@/domain/people';
import { buildTalksModel } from '@/domain/talks/model';
import { norm } from '@/domain/text';
import { parseTodos } from '@/domain/todos';
import type { Values } from '@/domain/rows';

export interface PlanSources {
  todos: Values;
  talks: TalksData;
  /** null ohne Rolle hr: dann gehen keine Personen mit. */
  hr: HrRaw | null;
  team: Person[];
  /** Kürzel der angemeldeten Person für neue To-dos, '' ohne Spalte Owner. */
  me: string;
}

export interface Proposal {
  plan: AiPlan;
  reply: string;
  items: PreviewItem[];
  /** Überschrift je Eintrag, wo `label` nur ein Schlüssel ist (Talks). */
  titles: Record<string, string>;
  /** Vorgemerkte Einträge, zu denen nichts vorgeschlagen wurde. */
  open: number;
}

/** Vorname, Kürzel oder ganzer Name → Kürzel. */
const kuerzelOf = (team: Person[], name: string): string | undefined => {
  const wanted = norm(name);
  return team.find((p) => [p.name, p.kuerzel, ...p.aliases].some((a) => norm(a) === wanted))
    ?.kuerzel;
};

/** Warteschlange → Anfrage → Vorschlag → Vorschau. null = zu keiner Notiz gibt es noch einen Eintrag. */
export async function propose(
  queue: Queue,
  src: PlanSources,
  getToken: (forceRefresh?: boolean) => Promise<string>,
  opts?: {
    wantReply?: boolean;
    extra?: string[];
    previous?: AiPlan | null;
    prevItems?: PreviewItem[];
  },
): Promise<Proposal | null> {
  const today = new Date();
  const todos = parseTodos(src.todos, today);
  const people = src.hr ? buildPeople(src.hr, today) : [];
  const talks = buildTalksModel(src.talks, today).talks;

  const { request, restore } = buildRequest(
    queue,
    { todos, people, talks, team: src.team },
    {
      mode: 'thorough',
      today,
      wantReply: opts?.wantReply,
      extra: opts?.extra,
      previous: opts?.previous,
    },
  );
  const sent = request.todos.length + request.people.length + request.talks.length;
  if (!sent && !request.free.length) return null;

  const todoById = new Map(todos.map((t) => [t.id, t]));
  const personByKey = new Map(people.map((p) => [p.key, p]));
  const talkByKey = new Map(talks.map((t) => [t.key, t]));
  const look: Lookup = {
    todo: (id) => todoById.get(id),
    person: (key) => personByKey.get(key),
    talk: (key) => talkByKey.get(key),
    owner: (name) => kuerzelOf(src.team, name),
    areas: [...new Set(todos.map((t) => t.area).filter(Boolean))],
  };
  const plan = restore(await requestPlan(request, getToken));
  const items = buildPreview(withDefaultOwner(plan, src.me), look, opts?.prevItems);

  const titles: Record<string, string> = {};
  const handled = new Set<string>();
  for (const i of items) {
    if (i.kind === 'todo') handled.add(`todos:${i.todoId}`);
    else if (i.kind === 'hr') handled.add(`people:${i.key}`);
    else if (i.kind === 'talk' || i.kind === 'step') {
      handled.add(`talks:${i.talkKey}`);
      const t = talkByKey.get(i.talkKey);
      if (t) {
        const name = [t.date ? formatShort(t.date, today) : '', t.title].filter(Boolean).join(' ');
        titles[i.id] = i.kind === 'step' ? `${name} · ${i.step}` : name;
      }
    }
  }
  const asked = [
    ...request.todos.map((t) => `todos:${t.id}`),
    ...Object.keys(queue.people).map((k) => `people:${k}`),
    ...request.talks.map((t) => `talks:${t.key}`),
  ];
  return {
    plan,
    reply: plan.reply,
    items,
    titles,
    open: asked.filter((k) => !handled.has(k)).length,
  };
}
