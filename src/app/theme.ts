import { useEffect } from 'react';
import { useSetting } from './settings';

export type Theme = 'light' | 'dark' | 'system';
export type Palette = 'psng' | 'netz' | 'psychedelic' | 'medieval' | 'arcane' | 'love' | 'kosmos';

const KEY = 'psng-theme';
const PALETTE_KEY = 'psng-palette';

/** Alle Paletten, Standard zuerst. Die Farben stehen in src/ui/tokens.css und src/ui/themes.css. */
export const PALETTES: { value: Palette; label: string }[] = [
  { value: 'psng', label: 'PSNG (Standard)' },
  { value: 'psychedelic', label: 'Psychedelic' },
  { value: 'medieval', label: 'Medieval' },
  { value: 'arcane', label: 'Arcane' },
  { value: 'love', label: 'Love' },
  { value: 'kosmos', label: 'Kosmos' },
  { value: 'netz', label: 'Net of PSNG' },
];

const isTheme = (v: string): v is Theme => v === 'light' || v === 'dark' || v === 'system';
const isPalette = (v: string): v is Palette => PALETTES.some((p) => p.value === v);

function applyTheme(theme: Theme) {
  if (theme === 'system') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', theme);
}

function applyPalette(palette: Palette) {
  document.documentElement.setAttribute('data-palette', palette);
}

/** Die Browserleiste (Handy, installierte App) übernimmt den Hintergrund der aktiven Palette. */
export function syncThemeColor(): void {
  const color = getComputedStyle(document.documentElement).backgroundColor;
  if (!color) return;
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.appendChild(meta);
  }
  meta.content = color;
}

function readStored<T extends string>(key: string, fallback: T, isValid: (v: string) => v is T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw !== null && isValid(raw) ? raw : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Setzt gespeichertes Design und Palette, bevor React rendert (in main.tsx). Dieselbe Logik steht
 * als klassisches Skript in public/theme-init.js im Kopf der Seite, damit auch der erste Frame stimmt.
 */
export function initAppearance(): void {
  applyTheme(readStored<Theme>(KEY, 'system', isTheme));
  applyPalette(readStored<Palette>(PALETTE_KEY, 'psng', isPalette));
  syncThemeColor();
  // „System“ wechselt mit dem Gerät: Leiste nachziehen.
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener('change', syncThemeColor);
}

/** Design der App. Gespeichert wird nur Hell oder Dunkel, „System“ ist der Standard. */
export function useTheme() {
  const [theme, setTheme] = useSetting<Theme>(KEY, 'system', isTheme);
  const [palette, setPalette] = useSetting<Palette>(PALETTE_KEY, 'psng', isPalette);
  useEffect(() => {
    applyTheme(theme);
    applyPalette(palette);
    syncThemeColor();
  }, [theme, palette]);
  return { theme, setTheme, palette, setPalette };
}
