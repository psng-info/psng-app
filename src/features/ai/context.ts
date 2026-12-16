import { createContext, useContext } from 'react';
import type { Queue, QueueKind } from '@/domain/ai/queue';

export interface AiApi {
  queue: Queue;
  /** Hängt Text an die Notiz zu einem Eintrag an. */
  add: (kind: QueueKind, id: string, text: string) => void;
  remove: (kind: QueueKind, id: string) => void;
  /** Ersetzt die ganze Warteschlange (nach dem Übernehmen, Verwerfen, Rückgängig). */
  update: (change: (queue: Queue) => Queue) => void;
}

/** null = KI aus oder kein Provider: dann zeigt die Oberfläche nichts davon. */
export const AiContext = createContext<AiApi | null>(null);

export const useAi = (): AiApi | null => useContext(AiContext);
