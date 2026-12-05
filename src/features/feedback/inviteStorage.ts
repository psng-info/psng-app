import { INITIAL_INVITE, inviteNewSession, parseInvite, type InviteState } from '@/domain/feedback';

const KEY = 'psng-feedback';
const COUNTED = 'psng-feedback-counted';

export function saveInvite(state: InviteState): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Speicher voll oder Privatmodus: die Einladung gilt dann nur für diese Sitzung.
  }
}

/** Liest den Zustand und zählt dabei höchstens einmal pro Browser-Sitzung eine Sitzung dazu. Jeder Zugriff fängt Fehler ab. */
export function loadInvite(): InviteState {
  let state = INITIAL_INVITE;
  try {
    state = parseInvite(window.localStorage.getItem(KEY));
  } catch {
    return state;
  }
  try {
    if (window.sessionStorage.getItem(COUNTED) !== '1') {
      window.sessionStorage.setItem(COUNTED, '1');
      state = inviteNewSession(state);
      saveInvite(state);
    }
  } catch {
    // Ohne Sitzungsspeicher bleibt der Zähler, wie er war.
  }
  return state;
}
