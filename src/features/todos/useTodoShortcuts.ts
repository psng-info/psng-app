import { useEffect, useRef } from 'react';

export interface TodoShortcutHandlers {
  /** j, k und Pfeile: Auswahl in der Liste verschieben (+1 oder -1). */
  onMove: (delta: 1 | -1) => void;
  /** x: To-do der fokussierten Zeile oder des offenen Details abhaken. */
  onComplete: () => void;
  /** z: letztes Abhaken rückgängig machen. */
  onUndo: () => void;
  /** n: neues To-do. */
  onNew: () => void;
  /** /: Suche. */
  onSearch: () => void;
  /** Esc: Detail schließen. */
  onClose: () => void;
  /** ?: Übersicht. */
  onHelp: () => void;
}

const TYPING = /^(INPUT|TEXTAREA|SELECT)$/;

/**
 * Tastenkürzel der To-do-Ansicht. Sie greifen nicht, wenn der Fokus in einer Eingabe liegt,
 * ein Dialog offen ist oder eine Sondertaste (Strg, Alt, Cmd) gedrückt wird.
 * Pfeil hoch und runter zählen nur, solange der Fokus auf einer Zeile liegt, sonst scrollt die Seite wie gewohnt.
 */
export function useTodoShortcuts(handlers: TodoShortcutHandlers): void {
  const ref = useRef(handlers);
  useEffect(() => {
    ref.current = handlers;
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target instanceof HTMLElement ? e.target : null;
      if (el && (TYPING.test(el.tagName) || el.isContentEditable)) return;
      if (document.querySelector('[role="dialog"]')) return;
      const h = ref.current;
      const onRow = !!el?.closest('[data-todo-id]');
      switch (e.key) {
        case 'j':
          h.onMove(1);
          break;
        case 'k':
          h.onMove(-1);
          break;
        case 'ArrowDown':
          if (!onRow) return;
          h.onMove(1);
          break;
        case 'ArrowUp':
          if (!onRow) return;
          h.onMove(-1);
          break;
        case 'x':
          h.onComplete();
          break;
        case 'z':
          h.onUndo();
          break;
        case 'n':
          h.onNew();
          break;
        case '/':
          h.onSearch();
          break;
        case 'Escape':
          h.onClose();
          break;
        case '?':
          h.onHelp();
          break;
        default:
          return;
      }
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
