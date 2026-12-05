import { useCallback, useRef } from 'react';

/**
 * Zählt Klicks und ruft `onTrigger`, sobald `count` Klicks innerhalb von `windowMs` fallen.
 * Gibt den Click-Handler zurück. Einzelne Klicks bleiben davon unberührt.
 */
export function useSecretClicks(onTrigger: () => void, count = 7, windowMs = 3000): () => void {
  const times = useRef<number[]>([]);
  return useCallback(() => {
    const now = Date.now();
    times.current = [...times.current.filter((t) => now - t < windowMs), now];
    if (times.current.length >= count) {
      times.current = [];
      onTrigger();
    }
  }, [onTrigger, count, windowMs]);
}
