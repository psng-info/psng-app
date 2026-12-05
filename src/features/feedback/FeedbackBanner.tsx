import { useState } from 'react';
import { shouldInvite } from '@/domain/feedback';
import { useIntro } from '@/features/help/useIntro';
import { Button } from '@/ui/shadcn/button';
import { useHasRole } from '../access/CurrentUser';
import { useFeedback } from './useFeedback';

/**
 * Ruhiger Einladungsstreifen ab der 3. Sitzung, wie der Intro-Streifen und nie gleichzeitig mit ihm.
 * Nicht für Personen mit Rolle admin.
 */
export function FeedbackBanner() {
  const { invite, openFeedback, inviteLater, inviteNever } = useFeedback();
  const { noticeVisible } = useIntro();
  const isAdmin = useHasRole('admin');
  // Zeitpunkt des Öffnens der App genügt: die Ruhezeit rechnet in Tagen.
  const [now] = useState(() => Date.now());
  if (!shouldInvite(invite, { now, isAdmin, introVisible: noticeVisible })) return null;
  return (
    <section
      aria-label="Feedback erbeten"
      className="bg-surface border-line mb-6 flex flex-col gap-1 rounded-[10px] border px-4 py-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3 sm:py-1 sm:pr-2"
    >
      <p className="py-1 sm:py-2">
        Du nutzt die App schon eine Weile. Was hilft dir, was fehlt? Zwei Minuten reichen.
      </p>
      <div className="-ml-3 flex flex-wrap items-center sm:ml-0">
        <Button type="button" size="sm" onClick={openFeedback}>
          Feedback geben
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={inviteLater}>
          Später
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={inviteNever}>
          Nicht mehr fragen
        </Button>
      </div>
    </section>
  );
}
