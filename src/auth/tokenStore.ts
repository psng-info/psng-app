/**
 * Hält Token, Ablaufzeit und E-Mail im sessionStorage (ADR 0008).
 * sessionStorage gilt nur für den Tab: Neuladen überlebt, Tab schließen löscht.
 * Jeder Zugriff in try/catch, weil Storage gesperrt oder voll sein kann.
 */
export const TOKEN_STORAGE_KEY = 'psng.session';

export interface StoredSession {
  token: string;
  /** Ablaufzeit in ms seit 1970. */
  expiresAt: number;
  email: string | null;
}

export function saveStoredSession(s: StoredSession): void {
  try {
    sessionStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(s));
  } catch {
    // Ohne Storage bleibt die Anmeldung nur im Speicher.
  }
}

/** Liest und prüft den Eintrag. Ungültige Werte werden verworfen und gelöscht. */
export function loadStoredSession(): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(TOKEN_STORAGE_KEY);
    if (raw === null) return null;
    const v = JSON.parse(raw) as Partial<StoredSession> | null;
    if (
      v &&
      typeof v.token === 'string' &&
      v.token !== '' &&
      typeof v.expiresAt === 'number' &&
      Number.isFinite(v.expiresAt) &&
      (v.email === null || typeof v.email === 'string')
    ) {
      return { token: v.token, expiresAt: v.expiresAt, email: v.email };
    }
  } catch {
    // Kaputter Eintrag: unten löschen.
  }
  clearStoredSession();
  return null;
}

export function clearStoredSession(): void {
  try {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Nichts zu löschen, wenn Storage nicht erreichbar ist.
  }
}
