import { describe, expect, it } from 'vitest';
import { firstName, shouldShowWelcome } from './welcomeLogic';

describe('shouldShowWelcome', () => {
  it('zeigt nach einer echten Anmeldung', () => {
    expect(shouldShowWelcome({ freshLogin: true, isDemo: false, search: '' })).toBe(true);
  });
  it('zeigt nicht beim Neuladen mit gültiger Sitzung', () => {
    expect(shouldShowWelcome({ freshLogin: false, isDemo: false, search: '?welcome' })).toBe(false);
  });
  it('zeigt im Demo-Modus nur mit ?welcome', () => {
    expect(shouldShowWelcome({ freshLogin: false, isDemo: true, search: '' })).toBe(false);
    expect(shouldShowWelcome({ freshLogin: false, isDemo: true, search: '?welcome' })).toBe(true);
  });
});

describe('firstName', () => {
  it('nimmt das erste Wort', () => {
    expect(firstName('  Mara Beispiel ')).toBe('Mara');
    expect(firstName('')).toBe('');
  });
});
