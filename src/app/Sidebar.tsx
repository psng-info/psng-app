import { MessageSquareText } from 'lucide-react';
import { UserMenu } from '@/features/access/UserMenu';
import { useFeedback } from '@/features/feedback';
import { LogoMark } from '@/ui/blocks/LogoMark';
import { cn } from '@/ui/lib/utils';
import { FOOTER_NAV, visibleNav, type NavItem } from './nav';
import { navigate, type View } from './router';

/** Linke Seitenleiste ab 1024 px. */
export function Sidebar({
  active,
  isHr,
  isBpsa,
}: {
  active: View;
  isHr: boolean;
  isBpsa: boolean;
}) {
  return (
    <aside className="bg-surface-2 border-line fixed inset-y-0 left-0 z-30 hidden w-58 flex-col border-r lg:flex">
      <div className="px-3 pt-5 pb-4">
        <HomeLink />
      </div>

      <nav aria-label="Hauptnavigation" className="flex flex-col gap-1 px-3">
        {visibleNav(isHr, isBpsa).map((item) => (
          <SideLink key={item.view} item={item} current={active === item.view} />
        ))}
      </nav>

      <div className="border-line mt-auto flex flex-col gap-1 border-t px-3 py-3">
        <nav aria-label="Weitere Seiten" className="flex flex-col gap-1">
          {FOOTER_NAV.map((item) => (
            <SideLink key={item.view} item={item} current={active === item.view} />
          ))}
        </nav>
        <FeedbackButton />
        <div className="px-1">
          <UserMenu />
        </div>
      </div>
    </aside>
  );
}

/** Logo und Name, führt zur Startseite. */
export function HomeLink({ className }: { className?: string }) {
  return (
    <a
      href="#/todos"
      aria-label="Zur Startseite"
      onClick={(e) => {
        e.preventDefault();
        navigate('todos');
      }}
      className={cn(
        'hover:bg-line/60 flex items-center gap-3 rounded-lg px-2 py-1 transition-colors',
        className,
      )}
    >
      <LogoMark size={28} />
      <span className="font-display text-[17px] leading-6 font-semibold">PSNG Orga</span>
    </a>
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
      <item.icon className="size-5 shrink-0" aria-hidden="true" />
      {item.label}
    </a>
  );
}
