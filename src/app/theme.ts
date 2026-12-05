import { useEffect } from 'react';
import { useSetting } from './settings';

export type Theme = 'light' | 'dark' | 'system';
const KEY = 'psng-theme';

const isTheme = (v: string): v is Theme => v === 'light' || v === 'dark' || v === 'system';

function applyTheme(theme: Theme) {
  if (theme === 'system') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', theme);
}

/** Design der App. Gespeichert wird nur Hell oder Dunkel, „System“ ist der Standard. */
export function useTheme() {
  const [theme, setTheme] = useSetting<Theme>(KEY, 'system', isTheme);
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);
  return { theme, setTheme };
}
