/** Wann der Willkommen-Screen erscheint: nur nach einer echten Anmeldung, nie beim Neuladen. */
export function shouldShowWelcome(opts: {
  freshLogin: boolean;
  isDemo: boolean;
  search: string;
}): boolean {
  if (opts.isDemo) return new URLSearchParams(opts.search).has('welcome');
  return opts.freshLogin;
}

/** Vorname = erstes Wort des Namens. */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? '';
}
