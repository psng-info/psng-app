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
      className="bg-surface border-line mb-4 flex flex-col gap-1 rounded-lg border px-3 py-2 sm:mb-6 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3 sm:px-4 sm:py-1 sm:pr-2"
    >
      <p className="text-sm sm:py-2 sm:text-base">
        Neu hier? Die geführte Tour zeigt in zwei Minuten, wie die App funktioniert.
      </p>
      <div className="flex flex-wrap items-center gap-1.5 sm:ml-0 sm:gap-0">
        <Button type="button" size="sm" onClick={openIntro} className="max-sm:px-2.5">
          Tour starten
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={hideForSession}
          className="max-sm:px-2.5 sm:border-transparent sm:bg-transparent"
        >
          Später
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={hideForever}
          className="max-sm:px-2.5 sm:border-transparent sm:bg-transparent"
        >
          Ausblenden
        </Button>
      </div>
    </section>
  );
}
