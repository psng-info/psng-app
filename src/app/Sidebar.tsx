import { MessageSquareText, Sparkles } from 'lucide-react';
import { UserMenu } from '@/features/access/UserMenu';
import { useAi } from '@/features/ai/context';
import { useFeedback } from '@/features/feedback';
import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { LogoMark } from '@/ui/blocks/LogoMark';
import { ToastRegion, type ToastData } from '@/ui/blocks/Toast';
import { useSecretClicks } from '@/ui/lib/useSecretClicks';
import { cn } from '@/ui/lib/utils';
import { FOOTER_NAV, visibleNav, type NavItem } from './nav';
import { navigate, type View } from './router';
import { UndoButton } from './undo';

/** Linke Seitenleiste ab 1024 px. */
export function Sidebar({
  active,
  isHr,
  isBpsa,
  isKoordination,
}: {
  active: View;
  isHr: boolean;
  isBpsa: boolean;
  isKoordination: boolean;
}) {
  return (
    <aside className="fx-edge-r bg-surface-2 border-line fixed inset-y-0 left-0 z-30 hidden w-58 flex-col border-r lg:flex">
      <div className="px-3 pt-5 pb-4">
        <HomeLink />
      </div>

      <nav aria-label="Hauptnavigation" className="flex flex-col gap-1 px-3">
        {visibleNav(isHr, isBpsa, isKoordination).map((item) => (
          <SideLink key={item.view} item={item} current={active === item.view} />
        ))}
      </nav>

      <div className="border-line mt-auto flex flex-col gap-1 border-t px-3 py-3">
        <nav aria-label="Weitere Seiten" className="flex flex-col gap-1">
          {FOOTER_NAV.map((item) => (
            <SideLink key={item.view} item={item} current={active === item.view} />
          ))}
        </nav>
        <AiQuickButton />
        <UndoButton variant="bar" />
        <FeedbackButton />
        <div className="px-1">
          <UserMenu />
        </div>
      </div>
    </aside>
  );
}

/** Logo und Name, führt zur Willkommensseite. 7 Klicks in 3 Sekunden lösen eine kleine Überraschung aus. */
export function HomeLink({ className }: { className?: string }) {
  const [toast, setToast] = useState<ToastData | null>(null);
  const [bloom, setBloom] = useState(0);
  const onTrigger = useCallback(() => {
    setBloom((n) => n + 1);
    setToast({ id: Date.now(), message: "Gut gefunden. Weiter geht's." });
  }, []);
  const onSecret = useSecretClicks(onTrigger);
  const dismiss = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (bloom === 0) return;
    const timer = window.setTimeout(() => setBloom(0), 4000);
    return () => window.clearTimeout(timer);
  }, [bloom]);

  return (
    <>
      <a
        href="#/start"
        aria-label="PSNG Orga, zur Willkommensseite"
        onClick={(e) => {
          e.preventDefault();
          onSecret();
          navigate('start');
        }}
        className={cn(
          'hover:bg-line/60 flex min-h-11 items-center gap-3 rounded-lg px-2 py-1 transition-colors',
          className,
        )}
      >
        <span className="relative inline-flex">
          {bloom > 0 && (
            <span key={bloom} aria-hidden="true" className="logo-bloom">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <span key={i} style={{ '--i': i } as CSSProperties} />
              ))}
            </span>
          )}
          <LogoMark size={28} className={cn(bloom > 0 && 'logo-spin')} />
        </span>
        <span className="font-display text-[17px] leading-6 font-semibold">PSNG Orga</span>
      </a>
      <ToastRegion toast={toast} onDismiss={dismiss} />
    </>
  );
}

/** Schnelleingabe für freie Texte in der Seitenleiste (nur wenn KI aktiv). */
function AiQuickButton() {
  const ai = useAi();
  if (!ai) return null;
  return (
    <button
      type="button"
      onClick={ai.openInput}
      className="text-muted hover:bg-line/60 hover:text-fg flex min-h-11 items-center gap-3 rounded-lg px-3 text-left text-[14px]"
    >
      <Sparkles className="size-5 shrink-0" aria-hidden="true" />
      KI-Chat
    </button>
  );
}

/** Dezenter Eintrag unten in der Seitenleiste. */
function FeedbackButton() {
  const { openFeedback } = useFeedback();
  return (
    <button
      data-tour="feedback"
      type="button"
      onClick={openFeedback}
      className="text-muted hover:bg-line/60 hover:text-fg flex min-h-11 items-center gap-3 rounded-lg px-3 text-left text-[14px]"
    >
      <MessageSquareText className="size-5 shrink-0" aria-hidden="true" />
      Feedback geben
    </button>
  );
}

function SideLink({ item, current }: { item: NavItem; current: boolean }) {
  return (
    <a
      href={`#/${item.view}`}
      onClick={(e) => {
        e.preventDefault();
        navigate(item.view);
      }}
      aria-current={current ? 'page' : undefined}
      data-tour={`nav-${item.view}`}
      className={cn(
        'relative flex min-h-11 items-center gap-3 rounded-lg px-3 text-[15px]',
        current ? 'bg-surface font-bold' : 'hover:bg-line/60 text-fg',
      )}
    >
      {current && (
        <span
          aria-hidden="true"
          className="bg-accent-brand absolute top-2 bottom-2 -left-3 w-[3px] rounded-r"
        />
      )}
      <item.icon className={cn('size-5 shrink-0', current && 'fx-icon-glow')} aria-hidden="true" />
      {item.label}
    </a>
  );
}
