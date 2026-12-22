/**
 * Handy mit eingeschalteter „Desktopwebsite“ (Chrome, Android): Der Browser ignoriert dann die Angabe
 * `viewport` aus index.html, baut die Seite 980 px breit auf und verkleinert sie. Alles wird winzig, auch in der
 * installierten App. Ausschalten kann das nur die Person selbst, deshalb vergrößert die App ihre Maße passend.
 */

/** Kürzere Bildschirmseite, bis zu der ein Gerät als Handy gilt. Tablets sind auch in Desktop-Breite lesbar. */
const PHONE_MAX = 600;
/** Kleine Abweichungen (z. B. Handy im Querformat) bleiben, wie sie sind. */
const MIN_FACTOR = 1.2;

/** Wie viel breiter die Seite ist als der Bildschirm. 1 heißt: nichts zu tun. */
export function desktopSiteFactor(d: {
  pageWidth: number;
  screenWidth: number;
  screenHeight: number;
  touch: boolean;
}): number {
  const phone = d.touch && Math.min(d.screenWidth, d.screenHeight) <= PHONE_MAX;
  if (!phone || d.screenWidth <= 0) return 1;
  const factor = d.pageWidth / d.screenWidth;
  return factor >= MIN_FACTOR ? factor : 1;
}

const times = (css: string, unit: RegExp, factor: number): string =>
  css.replace(unit, (_, n: string, u: string) => `${+(Number(n) * factor).toFixed(3)}${u}`);

/** Werte wie `3.35544e+07px` (rounded-full) sind schon riesig und bleiben stehen. */
const PX = /(?<![\w#.+-])(-?\d*\.?\d+)(px)\b/g;
const PX_REM = /(\d*\.?\d+)(px|rem|em)\b/g;

/**
 * Alle Pixelmaße mal `factor`. In Media Queries zusätzlich rem, damit wieder die Handy-Regeln gelten.
 * Sonst wachsen rem-Maße über die Schriftgröße von `html` mit. Maße wie dvh und % stimmen schon.
 * Selektoren bleiben unberührt, denn Klassen wie `text-[13px]` tragen Maße im Namen.
 */
export function scaleCss(css: string, factor: number): string {
  const parts = css.split(/([^{};]*\{)/);
  const scaled = parts.map((part) => {
    if (!part.endsWith('{')) return times(part, PX, factor);
    return part.trimStart().startsWith('@media') ? times(part, PX_REM, factor) : part;
  });
  return `${scaled.join('')}html{font-size:${+(16 * factor).toFixed(3)}px}`;
}

/** Vor dem ersten Rendern aufrufen. Ohne Desktop-Ansicht passiert nichts. */
export function fixDesktopSite(): void {
  const measure = (): number =>
    desktopSiteFactor({
      pageWidth: document.documentElement.clientWidth,
      screenWidth: window.screen.width,
      screenHeight: window.screen.height,
      touch: navigator.maxTouchPoints > 0,
    });
  if (measure() === 1) return;
  try {
    const originals = [...document.styleSheets];
    const css = originals.flatMap((s) => [...s.cssRules].map((r) => r.cssText)).join('\n');
    const sheet = new CSSStyleSheet();
    const apply = (): void => sheet.replaceSync(scaleCss(css, measure()));
    apply();
    document.adoptedStyleSheets = [sheet];
    for (const s of originals) s.disabled = true;
    // Drehen ändert das Verhältnis von Seite zu Bildschirm.
    window.addEventListener('resize', apply);
  } catch {
    // Alter Browser: Die App bleibt klein, funktioniert aber.
  }
}
