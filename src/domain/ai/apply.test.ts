import { describe, expect, it } from 'vitest';
import { removeHandled, removeSent, restoreRemoved, withDefaultOwner } from './apply';
import type { AiPlan } from './plan';
import type { PreviewItem } from './preview';
import { emptyQueue, type Queue } from './queue';

const base = { why: '', lines: [], skipped: [] };
const todo = (todoId: string, ok = true): PreviewItem => ({
  ...base,
  kind: 'todo',
  id: `todo:${todoId}`,
  label: todoId,
  todoId,
  set: {},
  note: 'x',
  ok,
});
const talk: PreviewItem = {
  ...base,
  kind: 'talk',
  id: 'talk:L001',
  label: 'L001',
  talkKey: 'L001',
  set: {},
  note: 'x',
  ok: true,
};
const step: PreviewItem = {
  ...base,
  kind: 'step',
  id: 'step:L001',
  label: 'L001 Raum',
  talkKey: 'L001',
  step: 'Raum',
  status: 'erledigt',
  owner: '',
  note: '',
  ok: false,
};
const fresh: PreviewItem = {
  ...base,
  kind: 'new',
  id: 'new:1',
  label: 'Neu',
  fields: { 'To-do': 'Neu' },
  ok: true,
};

const queue: Queue = {
  todos: { T01: 'a', T02: 'b' },
  people: { 'anna alt': 'c' },
  talks: { L001: 'd' },
  free: ['e'],
};

describe('removeHandled', () => {
  it('entfernt nur Übernommenes, abgewählte und nicht zurückgekommene Notizen bleiben', () => {
    const next = removeHandled(queue, [todo('T01'), todo('T02', false)], new Set(['todo:T01']));
    expect(next).toEqual({ ...queue, todos: { T02: 'b' } });
  });

  it('behält eine Notiz, solange ein angehakter Eintrag dazu fehlschlug', () => {
    const next = removeHandled(queue, [talk, { ...step, ok: true }], new Set(['talk:L001']));
    expect(next.talks).toEqual({ L001: 'd' });
  });

  it('gilt als erledigt, wenn der Rest abgewählt war', () => {
    expect(removeHandled(queue, [talk, step], new Set(['talk:L001'])).talks).toEqual({});
  });

  it('leert freie Notizen nur, wenn alle angehakten neuen To-dos geschrieben sind', () => {
    const second = { ...fresh, id: 'new:2' };
    expect(removeHandled(queue, [fresh, second], new Set(['new:1'])).free).toEqual(['e']);
    expect(removeHandled(queue, [fresh], new Set(['new:1'])).free).toEqual([]);
    expect(removeHandled(queue, [todo('T01')], new Set(['todo:T01'])).free).toEqual(['e']);
  });

  it('leert freie Notizen auch bei per Freitext zugeordneten Einträgen ohne Fehler', () => {
    const matchedTodo = todo('T99');
    expect(removeHandled(queue, [matchedTodo], new Set(['todo:T99'])).free).toEqual([]);
    expect(removeHandled(queue, [matchedTodo, todo('T01')], new Set(['todo:T99'])).free).toEqual([
      'e',
    ]);
    const freeOnly = { ...emptyQueue(), free: ['e'] };
    expect(removeHandled(freeOnly, [matchedTodo], new Set(['todo:T99'])).free).toEqual([]);
  });

  it('ändert die alte Schlange nicht', () => {
    removeHandled(queue, [todo('T01')], new Set(['todo:T01']));
    expect(queue.todos).toEqual({ T01: 'a', T02: 'b' });
    expect(removeHandled(emptyQueue(), [], new Set())).toEqual(emptyQueue());
  });
});

describe('withDefaultOwner', () => {
  const plan: AiPlan = {
    todo: [],
    hr: [],
    talk: [],
    steps: [],
    reply: '',
    new: [
      { set: { 'To-do': 'A' }, why: '' },
      { set: { 'To-do': 'B', Owner: 'MM' }, why: '' },
    ],
  };

  it('setzt das Kürzel nur, wo kein Owner steht', () => {
    expect(withDefaultOwner(plan, 'LK').new.map((n) => n.set['Owner'])).toEqual(['LK', 'MM']);
    expect(withDefaultOwner(plan, '')).toBe(plan);
  });
});

describe('removeSent und restoreRemoved', () => {
  const items = [todo('T01'), fresh];
  const done = new Set(['todo:T01', 'new:1']);

  it('ohne Änderungen dazwischen wie removeHandled', () => {
    const { queue: next, removed } = removeSent(queue, queue, items, done);
    expect(next).toEqual(removeHandled(queue, items, done));
    expect(removed).toEqual({ todos: { T01: 'a' }, people: {}, talks: {}, free: ['e'] });
    expect(restoreRemoved(next, removed)).toEqual(queue);
  });

  it('was während der Verarbeitung dazukam, bleibt vorgemerkt', () => {
    const now: Queue = {
      ...queue,
      todos: { T01: 'a\nneue Zeile', T02: 'b', T03: 'später' },
      free: ['e', 'neuer Text'],
    };
    const { queue: next, removed } = removeSent(now, queue, items, done);
    expect(next.todos).toEqual({ T01: 'neue Zeile', T02: 'b', T03: 'später' });
    expect(next.free).toEqual(['neuer Text']);
    // Rückgängig bringt die alte Notiz zurück, ohne die neue zu verlieren.
    expect(restoreRemoved(next, removed)).toEqual(now);
  });

  it('während der Verarbeitung bearbeiteter freier Text gilt nicht als verarbeitet', () => {
    const now: Queue = { ...queue, free: ['e, aber anders'] };
    expect(removeSent(now, queue, items, done).queue.free).toEqual(['e, aber anders']);
  });

  it('eine inzwischen entfernte und neu geschriebene Notiz bleibt', () => {
    const now: Queue = { ...queue, todos: { T01: 'anders' }, free: [] };
    const { queue: next, removed } = removeSent(now, queue, items, done);
    expect(next.todos).toEqual({ T01: 'anders' });
    expect(removed).toEqual(emptyQueue());
  });
});
