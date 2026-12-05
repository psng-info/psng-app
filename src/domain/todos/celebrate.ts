/** Kleine Feier, wenn die Liste „Meine“ durch Abhaken leer wird. Reine Logik, ohne React. */

export const CELEBRATION_LINES = [
  'Alles erledigt. Das Protokoll ist sauber.',
  'Null offene Punkte. Peer Review bestanden.',
  'Hypothese bestätigt: Du bist durch.',
  'Liste leer. Zeit für Tee.',
  'Keine offenen Messwerte mehr. Das Labor ist aufgeräumt.',
  'Versuchsreihe abgeschlossen. Ergebnis: Feierabend.',
] as const;

/**
 * Feiern nur, wenn die Zahl eigener offener To-dos in dieser Sitzung von mindestens 1 auf 0
 * fällt und das Abhaken die Ursache war (nicht Laden, Filter oder Umziehen eines To-dos).
 */
export function shouldCelebrate(prev: number | null, now: number, checkedOff: boolean): boolean {
  return checkedOff && prev !== null && prev >= 1 && now === 0;
}

/** Wählt eine Zeile. `random` ist eine Zahl in [0, 1), damit der Test deterministisch bleibt. */
export function pickCelebrationLine(random: number): string {
  const i = Math.min(CELEBRATION_LINES.length - 1, Math.floor(random * CELEBRATION_LINES.length));
  return CELEBRATION_LINES[i] ?? CELEBRATION_LINES[0];
}
