import type { AiPlan } from './plan';
import type { PreviewItem } from './preview';
import type { Queue, QueueKind } from './queue';

/**
 * Kleine Regeln rund ums Übernehmen: Standard-Owner neuer To-dos und welche Notizen danach
 * aus der Warteschlange verschwinden.
 */

/** Neue To-dos ohne Owner bekommen die angemeldete Person, damit die Vorschau das zeigt. */
export function withDefaultOwner(plan: AiPlan, kuerzel: string): AiPlan {
  if (!kuerzel) return plan;
  return {
    ...plan,
    new: plan.new.map((n) => (n.set['Owner'] ? n : { ...n, set: { ...n.set, Owner: kuerzel } })),
  };
}

/** Zu welcher vorgemerkten Notiz ein Eintrag gehört. Neue To-dos gehören zu keiner bestimmten. */
function targetOf(item: PreviewItem): [QueueKind, string] | null {
  switch (item.kind) {
    case 'todo':
      return ['todos', item.todoId];
    case 'hr':
      return ['people', item.key];
    case 'talk':
    case 'step':
      return ['talks', item.talkKey];
    default:
      return null;
  }
}

/** Erledigt ist eine Notiz, wenn etwas davon geschrieben wurde und nichts Angehaktes fehlt. */
const handled = (items: PreviewItem[], done: ReadonlySet<string>): boolean =>
  items.some((i) => done.has(i.id)) && !items.some((i) => i.ok && !done.has(i.id));

/**
 * Entfernt nur Notizen, die im Vorschlag zurückkamen und übernommen wurden. Ganz abgewählte oder
 * fehlgeschlagene bleiben vorgemerkt. `done` = IDs der geschriebenen Einträge.
 */
export function removeHandled(
  queue: Queue,
  items: PreviewItem[],
  done: ReadonlySet<string>,
): Queue {
  const next: Queue = {
    todos: { ...queue.todos },
    people: { ...queue.people },
    talks: { ...queue.talks },
    free: [...queue.free],
  };
  for (const kind of ['todos', 'people', 'talks'] as const) {
    for (const id of Object.keys(next[kind])) {
      const own = items.filter((i) => {
        const t = targetOf(i);
        return t?.[0] === kind && t[1] === id;
      });
      if (handled(own, done)) delete next[kind][id];
    }
  }
  // Freie Notizen lassen sich keinem Eintrag zuordnen: gemeinsam mit allen neuen To-dos,
  // oder wenn zugeordnete Einträge (nicht aus der Warteschlange) ohne Fehler durchgingen.
  const allOkDone = !items.some((i) => i.ok && !done.has(i.id));
  const freeMatchedDone = items.some((i) => {
    if (!done.has(i.id)) return false;
    if (i.kind === 'new') return true;
    const t = targetOf(i);
    return !t || !(t[1] in queue[t[0]]);
  });
  if (
    next.free.length > 0 &&
    (handled(
      items.filter((i) => i.kind === 'new'),
      done,
    ) ||
      (allOkDone && freeMatchedDone))
  ) {
    next.free = [];
  }
  return next;
}

const KINDS = ['todos', 'people', 'talks'] as const;

/**
 * Wie `removeHandled`, aber gemessen an dem, was wirklich an Claude ging (`sent`). Was während der
 * Verarbeitung dazukam, bleibt vorgemerkt: neue Einträge ganz, angehängte Zeilen als Rest.
 * `removed` = die entfernten Notizen, für „Rückgängig“.
 */
export function removeSent(
  queue: Queue,
  sent: Queue,
  items: PreviewItem[],
  done: ReadonlySet<string>,
): { queue: Queue; removed: Queue } {
  const left = removeHandled(sent, items, done);
  const removed: Queue = { todos: {}, people: {}, talks: {}, free: [] };
  const next: Queue = {
    todos: { ...queue.todos },
    people: { ...queue.people },
    talks: { ...queue.talks },
    free: [...queue.free],
  };
  for (const kind of KINDS) {
    for (const [id, text] of Object.entries(sent[kind])) {
      const now = next[kind][id];
      if (id in left[kind] || now === undefined) continue;
      if (now === text) delete next[kind][id];
      else if (now.startsWith(`${text}\n`)) next[kind][id] = now.slice(text.length + 1);
      else continue;
      removed[kind][id] = text;
    }
  }
  if (!left.free.length) {
    for (const text of sent.free) {
      const at = next.free.indexOf(text);
      if (at < 0) continue;
      next.free.splice(at, 1);
      removed.free.push(text);
    }
  }
  return { queue: next, removed };
}

/** Legt entfernte Notizen zurück. Steht zum selben Eintrag inzwischen eine neue, bleiben beide. */
export function restoreRemoved(queue: Queue, removed: Queue): Queue {
  const join = (now: Record<string, string>, old: Record<string, string>) => ({
    ...now,
    ...Object.fromEntries(
      Object.entries(old).map(([id, text]) => [id, now[id] ? `${text}\n${now[id]}` : text]),
    ),
  });
  return {
    todos: join(queue.todos, removed.todos),
    people: join(queue.people, removed.people),
    talks: join(queue.talks, removed.talks),
    free: [...removed.free, ...queue.free],
  };
}
