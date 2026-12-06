/** WCAG-Kontrast ohne Abhängigkeit. Nimmt #rgb und #rrggbb. */
export type Rgb = [number, number, number];

export function parseHex(hex: string): Rgb {
  const h = hex.trim().replace(/^#/, '');
  const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h;
  if (!/^[0-9a-f]{6}$/i.test(full)) throw new Error(`Keine Hex-Farbe: ${hex}`);
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as Rgb;
}

/** Relative Luminanz nach WCAG 2.x. */
export function luminance([r, g, b]: Rgb): number {
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrast(a: Rgb, b: Rgb): number {
  const [la, lb] = [luminance(a), luminance(b)];
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Mischt `top` mit Anteil `share` (0 bis 1) über `base`, wie color-mix(in srgb). */
export function mix(base: Rgb, top: Rgb, share: number): Rgb {
  return base.map((v, i) => Math.round(v * (1 - share) + (top[i] as number) * share)) as Rgb;
}
