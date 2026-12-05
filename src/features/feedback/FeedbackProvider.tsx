import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { inviteLater, inviteNever, inviteSent, type InviteState } from '@/domain/feedback';
import { ToastRegion, type ToastData } from '@/ui/blocks';
import { FeedbackSheet } from './FeedbackSheet';
import { loadInvite, saveInvite } from './inviteStorage';
import { FeedbackContext, type FeedbackApi } from './useFeedback';

/** Hält Formular, Einladungszustand und den Dank-Hinweis. Gehört innerhalb von AccessGate. */
export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [invite, setInvite] = useState<InviteState>(loadInvite);
  const [toast, setToast] = useState<ToastData | null>(null);
  const seq = useRef(0);

  const update = useCallback((fn: (s: InviteState) => InviteState): void => {
    setInvite((s) => {
      const next = fn(s);
      saveInvite(next);
      return next;
    });
  }, []);

  const api = useMemo<FeedbackApi>(
    () => ({
      openFeedback: () => setOpen(true),
      invite,
      inviteLater: () => update(inviteLater),
      inviteNever: () => update(inviteNever),
    }),
    [invite, update],
  );

  const onSent = useCallback((): void => {
    update((s) => inviteSent(s, Date.now()));
    seq.current += 1;
    setToast({ id: seq.current, message: 'Danke für dein Feedback' });
  }, [update]);

  return (
    <FeedbackContext.Provider value={api}>
      {children}
      <FeedbackSheet open={open} onClose={() => setOpen(false)} onSent={onSent} />
      <ToastRegion toast={toast} onDismiss={() => setToast(null)} />
    </FeedbackContext.Provider>
  );
}
