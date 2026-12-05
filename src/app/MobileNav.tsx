import { UserMenu } from '@/features/access/UserMenu';
import { LogoMark } from '@/ui/blocks/LogoMark';
import { cn } from '@/ui/lib/utils';
import { visibleNav } from './nav';
import { navigate, type View } from './router';
import { ThemeToggle } from './ThemeToggle';

/** Kompakte Kopfzeile unter 1024 px. */
export function MobileHeader() {
  return (
    <header className="glass border-line sticky top-0 z-40 border-b pt-[env(safe-area-inset-top)] lg:hidden">
      <div className="mx-auto flex max-w-[1280px] items-center gap-3 px-4 py-1">
        <LogoMark size={28} />
        <h1 className="font-display text-[17px] leading-6 font-semibold">PSNG Orga</h1>
        <div className="ml-auto flex items-center gap-1">
          <ThemeToggle />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}

/** Tab-Leiste unten (Glas) unter 1024 px. */
export function TabBar({ active, isHr, isBpsa }: { active: View; isHr: boolean; isBpsa: boolean }) {
  return (
    <nav
      aria-label="Hauptnavigation mobil"
      className="glass border-line fixed inset-x-0 bottom-0 z-40 flex border-t pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {visibleNav(isHr, isBpsa).map((item) => {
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
            className={cn(
              'flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[13px] leading-4',
              current ? 'text-accent font-bold' : 'text-muted',
            )}
          >
            <item.icon className="size-5" aria-hidden="true" />
            {item.label}
          </a>
        );
      })}
    </nav>
  );
}
