import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearAllLocalData } from '@/data/clearLocal';
import { GoogleSession } from './google';
import {
  clearStoredSession,
  loadStoredSession,
  saveStoredSession,
  TOKEN_STORAGE_KEY,
} from './tokenStore';

const NOW = 1_800_000_000_000;
const HOUR = 3_600_000;

beforeEach(() => sessionStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe('tokenStore', () => {
  it('speichert und lädt Token, Ablaufzeit und E-Mail', () => {
    saveStoredSession({ token: 'abc', expiresAt: NOW + HOUR, email: 'a@psng.test' });
    expect(loadStoredSession()).toEqual({
      token: 'abc',
      expiresAt: NOW + HOUR,
      email: 'a@psng.test',
    });
  });

  it('verwirft und löscht ungültige Einträge', () => {
    const bad = [
      'kein json',
      '{"token":1}',
      '{"token":"x","expiresAt":"morgen","email":null}',
      'null',
    ];
    for (const raw of bad) {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, raw);
      expect(loadStoredSession()).toBeNull();
      expect(sessionStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
    }
  });

  it('übersteht gesperrten Storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('gesperrt');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('gesperrt');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('gesperrt');
    });
    expect(loadStoredSession()).toBeNull();
    expect(() => saveStoredSession({ token: 't', expiresAt: 1, email: null })).not.toThrow();
    expect(() => clearStoredSession()).not.toThrow();
  });
});

describe('GoogleSession.restore', () => {
  it('übernimmt ein Token mit genug Restlaufzeit', async () => {
    saveStoredSession({ token: 'gut', expiresAt: NOW + HOUR, email: 'a@psng.test' });
    const s = new GoogleSession('cid');
    expect(s.restore(NOW)).toEqual({ email: 'a@psng.test' });
    expect(s.hasToken()).toBe(true);
    vi.useFakeTimers({ now: NOW });
    await expect(s.getToken()).resolves.toBe('gut');
    vi.useRealTimers();
  });

  it('übernimmt kein Token kurz vor Ablauf, merkt sich aber die E-Mail', () => {
    saveStoredSession({ token: 'alt', expiresAt: NOW + 60_000, email: 'a@psng.test' });
    const s = new GoogleSession('cid');
    expect(s.restore(NOW)).toBeNull();
    expect(s.hasToken()).toBe(false);
    expect(s.restoredHint()).toBe('a@psng.test');
  });

  it('ohne Eintrag: nichts wiederhergestellt', () => {
    const s = new GoogleSession('cid');
    expect(s.restore(NOW)).toBeNull();
    expect(s.restoredHint()).toBeNull();
  });

  it('Abmelden löscht den Eintrag', async () => {
    saveStoredSession({ token: 'gut', expiresAt: NOW + HOUR, email: null });
    const s = new GoogleSession('cid');
    s.restore(NOW);
    await s.revoke();
    expect(sessionStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });
});

describe('clearAllLocalData', () => {
  it('löscht die Sitzung im sessionStorage', async () => {
    saveStoredSession({ token: 't', expiresAt: NOW + HOUR, email: 'a@psng.test' });
    await clearAllLocalData();
    expect(sessionStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });
});
