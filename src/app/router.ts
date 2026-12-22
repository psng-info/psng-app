import { useSyncExternalStore } from 'react';

export type View =
  'start' | 'talks' | 'todos' | 'kandidaten' | 'bpsa' | 'timeline' | 'einstellungen' | 'hilfe';
/** Ansicht der To-dos: ohne Angabe „Meine“, mit `alle` die Liste aller To-dos. */
export type TodoScope = 'meine' | 'alle';
export interface Route {
  view: View;
  /** Talk-Schlüssel oder To-do-ID (geöffnetes Detail). */
  param?: string;
  /** Nur bei `todos`: `alle`. Fehlt es, gilt „Meine“. */
  scope?: 'alle';
}

const decode = (s: string | undefined): string | undefined => {
  if (!s) return undefined;
  try {
    return decodeURIComponent(s);
  } catch {
    return undefined;
  }
};

/**
 * Wandelt einen Hash in eine Route um.
 * `#/todos` (Meine, Startseite), `#/todos/alle`, `#/todos/<ID>`, `#/todos/alle/<ID>`, `#/talks/<Schlüssel>`.
 * `#/start` ist die Willkommensseite hinter dem Logo.
 * `#/meine` (alter Link) und Unbekanntes führen zu `todos`.
 */
export function parseHash(hash: string): Route {
  const [, first, second, third] = hash.replace(/^#/, '').split('/');
  if (first === 'todos') {
    if (second === 'alle') {
      const param = decode(third);
      return param ? { view: 'todos', scope: 'alle', param } : { view: 'todos', scope: 'alle' };
    }
    const param = decode(second);
    return param ? { view: 'todos', param } : { view: 'todos' };
  }
  if (first === 'start') return { view: 'start' };
  if (first === 'kandidaten') return { view: 'kandidaten' };
  if (first === 'bpsa') return { view: 'bpsa' };
  if (first === 'timeline') return { view: 'timeline' };
  if (first === 'einstellungen') return { view: 'einstellungen' };
  if (first === 'hilfe') return { view: 'hilfe' };
  if (first === 'talks') {
    const param = decode(second);
    return param ? { view: 'talks', param } : { view: 'talks' };
  }
  return { view: 'todos' };
}

/** Ist der Hash der alte Link `#/meine`? Dann ersetzt die App ihn durch `#/todos`. */
export const isLegacyMeine = (hash: string): boolean => /^#\/meine(\/|$)/.test(hash);

export function navigate(view: View, param?: string): void {
  window.location.hash = param ? `#/${view}/${encodeURIComponent(param)}` : `#/${view}`;
}

/** Hash für die To-do-Ansicht: Meine oder Alle, optional mit geöffnetem Detail. */
export function todosHash(scope: TodoScope, id?: string): string {
  const base = scope === 'alle' ? '#/todos/alle' : '#/todos';
  return id ? `${base}/${encodeURIComponent(id)}` : base;
}

/** To-do-Ansicht öffnen. `replace` ersetzt den Verlaufseintrag (Auswahl mit Tastatur), sonst gibt es einen neuen. */
export function navigateTodos(scope: TodoScope, id?: string, replace = false): void {
  const hash = todosHash(scope, id);
  if (replace) window.location.replace(hash);
  else window.location.hash = hash;
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

const getHash = () => window.location.hash;

export function useHashRoute(): Route {
  const hash = useSyncExternalStore(subscribe, getHash);
  return parseHash(hash);
}
