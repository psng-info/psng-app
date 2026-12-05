import { Button } from '@/ui/shadcn/button';
import { useIntro } from './useIntro';

/**
 * Ruhiger Hinweisstreifen oben im Inhalt, beim ersten Öffnen und auf jeder Seite, bis er
 * ausgeblendet ist. Kein Modal, keine Glasfläche.
 */
export function IntroBanner() {
  const { noticeVisible, openIntro, hideForSession, hideForever } = useIntro();
  if (!noticeVisible) return null;
  return (
    <section
      aria-label="Neu hier"
      className="bg-surface border-line mb-6 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-[10px] border py-1 pr-2 pl-4"
    >
      <p className="min-w-0 flex-1 py-2 basis-64">
        Neu hier? In zwei Minuten erklärt, wie die App funktioniert.
      </p>
      <div className="flex flex-wrap items-center">
        <Button type="button" size="sm" onClick={openIntro}>
          Jetzt lesen
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={hideForSession}>
          Später
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={hideForever}>
          Ausblenden
        </Button>
      </div>
    </section>
  );
}
