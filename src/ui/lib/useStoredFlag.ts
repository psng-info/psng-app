import { useCallback, useState } from 'react';

function read(key: string, fallback: boolean): boolean {
  try {
    const v = window.localStorage.getItem(key);
    return v === null ? fallback : v === '1';
  } catch {
    return fallback;
  }
}

/** Ein Ja/Nein-Zustand, der im Browser (localStorage) bleibt. Fehlt der Speicher, gilt er nur bis zum Neuladen. */
export function useStoredFlag(key: string, fallback: boolean): [boolean, (v: boolean) => void] {
  const [value, setValue] = useState(() => read(key, fallback));
  const set = useCallback(
    (v: boolean) => {
      setValue(v);
      try {
        window.localStorage.setItem(key, v ? '1' : '0');
      } catch {
        /* Speicher gesperrt oder voll: Zustand gilt nur für diese Sitzung. */
      }
    },
    [key],
  );
  return [value, set];
}
