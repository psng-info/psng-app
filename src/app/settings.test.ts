import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  resetSettingsMemory,
  useAiEnabled,
  useMoodEnabled,
  usePsngVideo,
  useSetting,
} from './settings';
import { initAppearance, useTheme } from './theme';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  resetSettingsMemory();
  document.documentElement.removeAttribute('data-theme');
  document.documentElement.removeAttribute('data-palette');
});

const isAb = (v: string): v is 'a' | 'b' => v === 'a' || v === 'b';

describe('useSetting', () => {
  it('nimmt den Standard bei fehlendem oder ungültigem Wert', () => {
    localStorage.setItem('k', 'zzz');
    const { result } = renderHook(() => useSetting<'a' | 'b'>('k', 'a', isAb));
    expect(result.current[0]).toBe('a');
  });

  it('speichert Abweichungen und entfernt den Eintrag beim Standard', () => {
    const { result } = renderHook(() => useSetting<'a' | 'b'>('k', 'a', isAb));
    act(() => result.current[1]('b'));
    expect(result.current[0]).toBe('b');
    expect(localStorage.getItem('k')).toBe('b');
    act(() => result.current[1]('a'));
    expect(localStorage.getItem('k')).toBeNull();
  });

  it('hält zwei Komponenten mit demselben Schlüssel synchron', () => {
    const one = renderHook(() => useSetting<'a' | 'b'>('k', 'a', isAb));
    const two = renderHook(() => useSetting<'a' | 'b'>('k', 'a', isAb));
    act(() => one.result.current[1]('b'));
    expect(two.result.current[0]).toBe('b');
  });

  it('läuft weiter, wenn der Speicher Fehler wirft', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('gesperrt');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('voll');
    });
    const { result } = renderHook(() => useSetting<'a' | 'b'>('k', 'a', isAb));
    expect(result.current[0]).toBe('a');
    act(() => result.current[1]('b'));
    expect(result.current[0]).toBe('b');
  });

  it('trennt Sitzung und Gerät', () => {
    const { result } = renderHook(() => useSetting<'a' | 'b'>('k', 'a', isAb, 'session'));
    act(() => result.current[1]('b'));
    expect(sessionStorage.getItem('k')).toBe('b');
    expect(localStorage.getItem('k')).toBeNull();
  });
});

describe('Einstellungen der App', () => {
  it('Mood-Meter ist standardmäßig an und lässt sich ausschalten', () => {
    const { result } = renderHook(() => useMoodEnabled());
    expect(result.current[0]).toBe(true);
    act(() => result.current[1](false));
    expect(result.current[0]).toBe(false);
    expect(localStorage.getItem('psng-mood')).toBe('off');
  });

  it('KI-Funktionen sind standardmäßig aus und lassen sich einschalten', () => {
    const { result } = renderHook(() => useAiEnabled());
    expect(result.current[0]).toBe(false);
    act(() => result.current[1](true));
    expect(result.current[0]).toBe(true);
    expect(localStorage.getItem('psng-ai')).toBe('on');
    act(() => result.current[1](false));
    expect(result.current[0]).toBe(false);
    expect(localStorage.getItem('psng-ai')).toBeNull();
  });

  it('Design setzt data-theme, System entfernt es', () => {
    const { result } = renderHook(() => useTheme());
    act(() => result.current.setTheme('dark'));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem('psng-theme')).toBe('dark');
    act(() => result.current.setTheme('system'));
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
    expect(localStorage.getItem('psng-theme')).toBeNull();
  });

  it('liest ein gespeichertes Design wie bisher aus psng-theme', () => {
    localStorage.setItem('psng-theme', 'light');
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe('light');
  });

  it('Palette setzt data-palette und wird in psng-palette gespeichert', () => {
    const { result } = renderHook(() => useTheme());
    expect(result.current.palette).toBe('psng');
    expect(document.documentElement.getAttribute('data-palette')).toBe('psng');
    act(() => result.current.setPalette('arcane'));
    expect(document.documentElement.getAttribute('data-palette')).toBe('arcane');
    expect(localStorage.getItem('psng-palette')).toBe('arcane');
    act(() => result.current.setPalette('psng'));
    expect(localStorage.getItem('psng-palette')).toBeNull();
  });

  it('initAppearance lädt gespeicherte Palette und Design vor dem Rendern', () => {
    localStorage.setItem('psng-palette', 'love');
    localStorage.setItem('psng-theme', 'dark');
    initAppearance();
    expect(document.documentElement.getAttribute('data-palette')).toBe('love');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('ungültige Palette fällt auf den Standard zurück', () => {
    localStorage.setItem('psng-palette', 'neon');
    initAppearance();
    expect(document.documentElement.getAttribute('data-palette')).toBe('psng');
  });

  it('PSNG-Netz-Video ist standardmäßig forward und speichert nur Abweichungen', () => {
    const { result } = renderHook(() => usePsngVideo());
    expect(result.current[0]).toBe('forward');
    act(() => result.current[1]('downward'));
    expect(result.current[0]).toBe('downward');
    expect(localStorage.getItem('psng-video')).toBe('downward');
    act(() => result.current[1]('forward'));
    expect(result.current[0]).toBe('forward');
    expect(localStorage.getItem('psng-video')).toBeNull();
  });
});
