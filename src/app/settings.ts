import { useCallback, useSyncExternalStore } from 'react';

/**
 * Einstellungen pro Gerät in localStorage (oder sessionStorage). Keine Personendaten, deshalb
 * werden sie beim Abmelden nicht gelöscht. Jeder Zugriff fängt Fehler ab (Privatmodus, Speicher voll).
 */
export type SettingScope = 'local' | 'session';

const listeners = new Set<() => void>();

function storageOf(scope: SettingScope): Storage | null {
  try {
    return scope === 'session' ? window.sessionStorage : window.localStorage;
  } catch {
    return null;
  }
}

function readRaw(scope: SettingScope, key: string): string | null {
  try {
    return storageOf(scope)?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function writeRaw(scope: SettingScope, key: string, value: string | null): void {
  try {
    const storage = storageOf(scope);
    if (!storage) return;
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, value);
  } catch {
    // Ignorieren: die Einstellung gilt dann nur, bis die Seite neu lädt.
  }
}

// Fällt der Speicher aus, hält dieser Zwischenspeicher den Wert wenigstens für die offene Seite.
const memory = new Map<string, string | null>();
const memKey = (scope: SettingScope, key: string) => `${scope}:${key}`;

function notify() {
  for (const l of listeners) l();
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  window.addEventListener('storage', onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener('storage', onChange);
  };
}

/**
 * Liest und schreibt eine Einstellung. `isValid` prüft den gespeicherten Text, alles Ungültige
 * gilt als nicht gesetzt. Der Standardwert wird nicht gespeichert, sondern der Eintrag entfernt.
 * Alle Komponenten mit demselben Schlüssel bleiben synchron.
 */
export function useSetting<T extends string>(
  key: string,
  fallback: T,
  isValid: (value: string) => value is T,
  scope: SettingScope = 'local',
): [T, (next: T) => void] {
  const mk = memKey(scope, key);
  const raw = useSyncExternalStore(
    subscribe,
    () => (memory.has(mk) ? (memory.get(mk) ?? null) : readRaw(scope, key)),
    () => null,
  );
  const value = raw !== null && isValid(raw) ? raw : fallback;

  const set = useCallback(
    (next: T) => {
      const stored = next === fallback ? null : next;
      memory.set(mk, stored);
      writeRaw(scope, key, stored);
      notify();
    },
    [fallback, key, mk, scope],
  );
  return [value, set];
}

/** Test-Hilfe: vergisst den Zwischenspeicher. */
export function resetSettingsMemory(): void {
  memory.clear();
  notify();
}

const isOnOff = (v: string): v is 'on' | 'off' => v === 'on' || v === 'off';

/** Mood-Meter anzeigen? Standard: aus. */
export function useMoodEnabled(): [boolean, (on: boolean) => void] {
  const [value, set] = useSetting<'on' | 'off'>('psng-mood', 'off', isOnOff);
  const setOn = useCallback((on: boolean) => set(on ? 'on' : 'off'), [set]);
  return [value === 'on', setOn];
}

/** BPSA-Inhalte anzeigen (nur mit Rolle bpsa von Bedeutung)? Standard: an. */
export function useBpsaEnabled(): [boolean, (on: boolean) => void] {
  const [value, set] = useSetting<'on' | 'off'>('psng-bpsa', 'on', isOnOff);
  const setOn = useCallback((on: boolean) => set(on ? 'on' : 'off'), [set]);
  return [value === 'on', setOn];
}

/** KI-Funktionen („Mit Claude verarbeiten“) auf diesem Gerät einschalten? Standard: aus. */
export function useAiEnabled(): [boolean, (on: boolean) => void] {
  const [value, set] = useSetting<'on' | 'off'>('psng-ai', 'off', isOnOff);
  const setOn = useCallback((on: boolean) => set(on ? 'on' : 'off'), [set]);
  return [value === 'on', setOn];
}

export type PsngVideo = 'forward' | 'downward';

const isPsngVideo = (v: string): v is PsngVideo => v === 'forward' || v === 'downward';

/** Hintergrundvideo der Palette „Net of PSNG“. Standard: Option A (forward). */
export function usePsngVideo(): [PsngVideo, (next: PsngVideo) => void] {
  return useSetting<PsngVideo>('psng-video', 'forward', isPsngVideo);
}
