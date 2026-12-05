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
      className="bg-surface border-line mb-6 flex flex-col gap-1 rounded-[10px] border px-4 py-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3 sm:py-1 sm:pr-2"
    >
      <p className="py-1 sm:py-2">
        Neu hier? Die geführte Tour zeigt in zwei Minuten, wie die App funktioniert.
      </p>
      <div className="-ml-3 flex flex-wrap items-center sm:ml-0">
        <Button type="button" size="sm" onClick={openIntro}>
          Tour starten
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
