import { createContext, useContext } from 'react';
import type { InviteState } from '@/domain/feedback';

export interface FeedbackApi {
  /** Öffnet das Feedback-Formular (Sheet). */
  openFeedback: () => void;
  invite: InviteState;
  /** „Später“: die Einladung kommt in 3 Sitzungen wieder. */
  inviteLater: () => void;
  /** „Nicht mehr fragen“. */
  inviteNever: () => void;
}

export const FeedbackContext = createContext<FeedbackApi | null>(null);

export function useFeedback(): FeedbackApi {
  const ctx = useContext(FeedbackContext);
  if (!ctx) throw new Error('useFeedback braucht FeedbackProvider');
  return ctx;
}
