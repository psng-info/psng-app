import { createContext, useContext } from 'react';
import type { Queue, QueueKind } from '@/domain/ai/queue';

export interface AiApi {
  queue: Queue;
  /** Hängt Text an die Notiz zu einem Eintrag an. */
  add: (kind: QueueKind, id: string, text: string) => void;
  /** Ersetzt die Notiz zu einem Eintrag. */
  edit: (kind: QueueKind, id: string, text: string) => void;
  remove: (kind: QueueKind, id: string) => void;
  /** Hängt einen freien Text (E-Mail, Chat, Notiz) an die Warteschlange an. */
  addFree: (text: string) => void;
  /** Ersetzt einen freien Text. */
  editFree: (index: number, text: string) => void;
  removeFree: (index: number) => void;
  /** Ersetzt die ganze Warteschlange (nach dem Übernehmen, Verwerfen, Rückgängig). */
  update: (change: (queue: Queue) => Queue) => void;
  inputOpen: boolean;
  openInput: () => void;
  closeInput: () => void;
}

/** null = KI aus oder kein Provider: dann zeigt die Oberfläche nichts davon. */
export const AiContext = createContext<AiApi | null>(null);

export const useAi = (): AiApi | null => useContext(AiContext);
