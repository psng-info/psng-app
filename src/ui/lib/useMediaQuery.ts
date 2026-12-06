import { useSyncExternalStore } from 'react';

/** Ob eine Media Query gerade zutrifft, z. B. `(min-width: 1024px)`. Ohne `matchMedia` (Tests): false. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window.matchMedia !== 'function') return () => undefined;
      const mq = window.matchMedia(query);
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    },
    () => typeof window.matchMedia === 'function' && window.matchMedia(query).matches,
    () => false,
  );
}

/** Ab 1024 px: Seitenleiste und Detailspalte statt Tab-Leiste und Bottom-Sheet. */
export const useIsDesktop = (): boolean => useMediaQuery('(min-width: 1024px)');

/** Grobe Zeigereingabe (Finger): Hover gibt es dort nicht, Infos müssen per Tippen erreichbar sein. */
export const useIsTouch = (): boolean => useMediaQuery('(pointer: coarse)');
