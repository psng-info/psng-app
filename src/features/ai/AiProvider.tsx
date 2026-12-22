import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAiEnabled } from '@/app/settings';
import { AI_ENABLED } from '@/data/config';
import {
  addFree as addFreeToQueue,
  emptyQueue,
  parseQueue,
  queueCount,
  removeFree as removeFreeFromQueue,
  serializeQueue,
  setFree,
  setNote,
  STORAGE_KEY,
  type Queue,
} from '@/domain/ai/queue';
import { AiContext, type AiApi } from './context';

const load = (): Queue => {
  try {
    return parseQueue(localStorage.getItem(STORAGE_KEY));
  } catch {
    return emptyQueue();
  }
};

/**
 * Hält die vorgemerkten Notizen. To-dos und Talks überleben ein Neuladen (localStorage), Notizen zu
 * Personen bleiben nur im Speicher. Beim Abmelden löscht `clearAllLocalData` den Eintrag.
 */
export function AiProvider({
  children,
  enabled,
}: {
  children: ReactNode;
  enabled?: boolean;
}) {
  const [aiOn] = useAiEnabled();
  const active = enabled ?? (AI_ENABLED && aiOn);
  return active ? <Enabled>{children}</Enabled> : children;
}

function Enabled({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState(load);
  const [inputOpen, setInputOpen] = useState(false);

  useEffect(() => {
    try {
      if (queueCount({ ...queue, people: {} })) {
        localStorage.setItem(STORAGE_KEY, serializeQueue(queue));
      } else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // localStorage gesperrt: die Notizen gelten dann nur bis zum Neuladen.
    }
  }, [queue]);

  const add = useCallback<AiApi['add']>((kind, id, text) => {
    if (!text.trim()) return;
    setQueue((q) => setNote(q, kind, id, [q[kind][id], text.trim()].filter(Boolean).join('\n')));
  }, []);
  const edit = useCallback<AiApi['edit']>((kind, id, text) => {
    setQueue((q) => setNote(q, kind, id, text));
  }, []);
  const remove = useCallback<AiApi['remove']>((kind, id) => {
    setQueue((q) => setNote(q, kind, id, ''));
  }, []);
  const addFree = useCallback<AiApi['addFree']>((text) => {
    setQueue((q) => addFreeToQueue(q, text));
  }, []);
  const editFree = useCallback<AiApi['editFree']>((index, text) => {
    setQueue((q) => setFree(q, index, text));
  }, []);
  const removeFree = useCallback<AiApi['removeFree']>((index) => {
    setQueue((q) => removeFreeFromQueue(q, index));
  }, []);
  const openInput = useCallback(() => setInputOpen(true), []);
  const closeInput = useCallback(() => setInputOpen(false), []);

  const api = useMemo<AiApi>(
    () => ({
      queue,
      add,
      edit,
      remove,
      addFree,
      editFree,
      removeFree,
      update: setQueue,
      inputOpen,
      openInput,
      closeInput,
    }),
    [
      queue,
      add,
      edit,
      remove,
      addFree,
      editFree,
      removeFree,
      inputOpen,
      openInput,
      closeInput,
    ],
  );
  return <AiContext.Provider value={api}>{children}</AiContext.Provider>;
}
