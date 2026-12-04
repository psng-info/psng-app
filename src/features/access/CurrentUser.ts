import { createContext, useContext } from 'react';
import type { Person, Role } from '@/domain/people';

/** Die angemeldete Person samt der E-Mail, mit der sie sich angemeldet hat. */
export interface CurrentUser extends Person {
  email: string;
}

export interface AccessInfo {
  user: CurrentUser;
  /** Alle Personen der Zugangsliste (Teamnamen für Owner-Auswahl). */
  team: Person[];
}

export const CurrentUserContext = createContext<AccessInfo | null>(null);

function useAccessInfo(): AccessInfo {
  const ctx = useContext(CurrentUserContext);
  if (!ctx) throw new Error('useCurrentUser braucht AccessGate');
  return ctx;
}

/** Angemeldete Person aus der Zugangsliste. Nur innerhalb von AccessGate. */
export function useCurrentUser(): CurrentUser {
  return useAccessInfo().user;
}

/** Teamliste aus dem Tab Zugang. */
export function useTeam(): Person[] {
  return useAccessInfo().team;
}

export function useHasRole(role: Role): boolean {
  return useCurrentUser().roles.has(role);
}
