import { Ellipsis, MessageSquareText, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { AccountRow } from '@/features/access/UserMenu';
import { useAi } from '@/features/ai/context';
import { useFeedback } from '@/features/feedback';
import { cn } from '@/ui/lib/utils';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/ui/shadcn/sheet';
import { FOOTER_NAV, TAB_LIMIT, visibleNav, type NavItem } from './nav';
import { navigate, type View } from './router';
import { HomeLink } from './Sidebar';
import { UndoButton } from './undo';

/** Kompakte Kopfzeile unter 1024 px. */
export function MobileHeader() {
  return (
    <header className="glass fx-edge-b border-line sticky top-0 z-40 border-b pt-[env(safe-area-inset-top)] lg:hidden">
      <div className="mx-auto flex max-w-[1280px] items-center px-2 py-1">
        <HomeLink />
        <div className="ml-auto flex items-center gap-1">
          <AiMobileButton />
          <UndoButton variant="icon" />
        </div>
      </div>
    </header>
  );
}

function AiMobileButton() {
  const ai = useAi();
  if (!ai) return null;
  return (
    <button
      type="button"
      onClick={ai.openInput}
      aria-label="KI-Chat"
      title="KI-Chat"
      className="hover:bg-line/60 inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg"
    >
      <Sparkles className="size-5" aria-hidden="true" />
    </button>
  );
}

const tabClass = (current: boolean) =>
  cn(
    'flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 text-xs leading-4',
    current ? 'text-accent font-bold' : 'text-muted',
  );

/**
 * Tab-Leiste unten (Glas) unter 1024 px: bis zu vier Ansichten plus „Mehr“. Weitere Ansichten
 * (wer mehrere Rollen hat) stehen im „Mehr“-Sheet, zusammen mit Quellen und Hilfe, Einstellungen und Konto.
 */
export function TabBar({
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
  const [moreOpen, setMoreOpen] = useState(false);
  const { openFeedback } = useFeedback();
  const all = visibleNav(isHr, isBpsa, isKoordination);
  const tabs = all.slice(0, TAB_LIMIT);
  const overflow = all.slice(TAB_LIMIT);
  const moreViews: View[] = [...overflow, ...FOOTER_NAV].map((i) => i.view);
  const moreActive = moreViews.includes(active);

  return (
    <>
      <nav
        aria-label="Hauptnavigation mobil"
        className="glass fx-edge-t border-line fixed inset-x-0 bottom-0 z-40 flex border-t pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {tabs.map((item) => {
          const current = active === item.view;
          return (
            <a
              key={item.view}
              href={`#/${item.view}`}
              onClick={(e) => {
                e.preventDefault();
                navigate(item.view);
              }}
              aria-current={current ? 'page' : undefined}
              aria-label={item.tabLabel ? item.label : undefined}
              data-tour={`nav-${item.view}`}
              className={tabClass(current)}
            >
              <item.icon className={cn('size-5', current && 'fx-icon-glow')} aria-hidden="true" />
              <span className="max-w-full truncate">{item.tabLabel ?? item.label}</span>
            </a>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-haspopup="dialog"
          className={tabClass(moreActive)}
        >
          <Ellipsis className="size-5" aria-hidden="true" />
          Mehr
        </button>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="gap-2 lg:hidden">
          <SheetTitle>Mehr</SheetTitle>
          <SheetDescription className="sr-only">
            Weitere Seiten, Einstellungen und Konto
          </SheetDescription>
          <nav aria-label="Weitere Seiten mobil" className="flex flex-col">
            {[...overflow, ...FOOTER_NAV].map((item) => (
              <MoreLink
                key={item.view}
                item={item}
                current={active === item.view}
                onGo={() => setMoreOpen(false)}
              />
            ))}
          </nav>
          <button
            type="button"
            onClick={() => {
              setMoreOpen(false);
              openFeedback();
            }}
            className="text-muted hover:bg-surface-2 flex min-h-12 items-center gap-3 rounded-lg px-3 text-left"
          >
            <MessageSquareText className="size-5 shrink-0" aria-hidden="true" />
            Feedback geben
          </button>
          <div className="border-line border-t pt-2">
            <AccountRow />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

function MoreLink({ item, current, onGo }: { item: NavItem; current: boolean; onGo: () => void }) {
  return (
    <a
      href={`#/${item.view}`}
      onClick={(e) => {
        e.preventDefault();
        onGo();
        navigate(item.view);
      }}
      aria-current={current ? 'page' : undefined}
      className={cn(
        'flex min-h-12 items-center gap-3 rounded-lg px-3',
        current ? 'bg-accent-soft text-accent font-bold' : 'hover:bg-surface-2',
      )}
    >
      <item.icon className="size-5 shrink-0" aria-hidden="true" />
      {item.label}
    </a>
  );
}
