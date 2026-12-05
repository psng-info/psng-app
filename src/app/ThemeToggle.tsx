import { Monitor, Moon, Sun } from 'lucide-react';
import { cn } from '@/ui/lib/utils';
import { useTheme, type Theme } from './theme';

const THEME_NEXT: Record<Theme, Theme> = { system: 'light', light: 'dark', dark: 'system' };
const THEME_LABEL: Record<Theme, string> = {
  system: 'Design: System',
  light: 'Design: Hell',
  dark: 'Design: Dunkel',
};
const THEME_ICON = { system: Monitor, light: Sun, dark: Moon } as const;

/** Wechselt reihum System, Hell, Dunkel. Mit `withLabel` als Zeile für die Seitenleiste. */
export function ThemeToggle({ withLabel = false }: { withLabel?: boolean }) {
  const { theme, setTheme } = useTheme();
  const Icon = THEME_ICON[theme];
  return (
    <button
      type="button"
      onClick={() => setTheme(THEME_NEXT[theme])}
      aria-label={`${THEME_LABEL[theme]}. Wechseln`}
      title={THEME_LABEL[theme]}
      className={cn(
        'hover:bg-line/60 inline-flex min-h-11 items-center rounded-lg text-sm',
        withLabel ? 'w-full gap-3 px-3' : 'size-11 justify-center',
      )}
    >
      <Icon className="size-5" aria-hidden="true" />
      {withLabel && <span>{THEME_LABEL[theme]}</span>}
    </button>
  );
}
