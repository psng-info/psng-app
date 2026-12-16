/// <reference types="node" />
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { contrast, mix, parseHex, type Rgb } from './lib/contrast';

const SRC = join(process.cwd(), 'src');
const read = (rel: string) => readFileSync(join(SRC, rel), 'utf8');
const themesCss = read('ui/themes.css');
const tokensCss = read('ui/tokens.css');

/* ---------- Keine rohen Farben außerhalb der Token-Dateien ---------- */

// Token-Dateien, Tests und die Foto-Liste (enthält URLs mit #) sind ausgenommen.
const EXEMPT = new Set(['ui/tokens.css', 'ui/themes.css', 'app/photos.ts']);

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

// #rgb, #rrggbb (auch mit Alpha) sowie rgb(, rgba(, hsl(, hsla(, oklch(.
const RAW_COLOR = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch)\(/;

describe('rohe Farben', () => {
  it('stehen nur in tokens.css und themes.css, sonst Tokens (var(--…))', () => {
    const hits: string[] = [];
    for (const file of walk(SRC)) {
      const rel = relative(SRC, file).split('\\').join('/');
      if (EXEMPT.has(rel) || /\.test\.tsx?$/.test(rel) || rel.startsWith('test/')) continue;
      if (!/\.(tsx?|css|html)$/.test(rel)) continue;
      readFileSync(file, 'utf8')
        .split('\n')
        .forEach((line, i) => {
          if (RAW_COLOR.test(line)) hits.push(`src/${rel}:${i + 1}: ${line.trim().slice(0, 100)}`);
        });
    }
    expect(
      hits,
      `Rohe Farbwerte gefunden. Nutze ein Token aus src/ui/tokens.css (z. B. var(--accent)):\n${hits.join('\n')}`,
    ).toEqual([]);
  });
});

/* ---------- Kontrast der Paletten (WCAG AA) ---------- */

type Mode = 'light' | 'dark';
type Tokens = Record<string, string>;

/** Liest alle `--name: light-dark(a, b);` aus den Blöcken `[data-palette='x']` einer Datei. */
function parsePalettes(css: string): Record<string, Record<Mode, Tokens>> {
  const out: Record<string, Record<Mode, Tokens>> = {};
  const block = /(?::where\(:root\),\s*)?\[data-palette='([a-z]+)'\]\s*\{([^}]*)\}/g;
  for (const m of css.matchAll(block)) {
    const [, name, body] = m as unknown as [string, string, string];
    const tokens: Record<Mode, Tokens> = { light: {}, dark: {} };
    const decl = /--([a-z0-9-]+):\s*light-dark\(\s*([^,]+?)\s*,\s*(.+?)\s*\)\s*;/g;
    for (const d of body.matchAll(decl)) {
      const [, key, light, dark] = d as unknown as [string, string, string, string];
      tokens.light[key] = light;
      tokens.dark[key] = dark;
    }
    out[name] = tokens;
  }
  return out;
}

const palettes = {
  ...parsePalettes(tokensCss),
  ...parsePalettes(themesCss),
};
const NAMES = ['psng', 'netz', 'psychedelic', 'medieval', 'arcane', 'love', 'kosmos'];
const MODES: Mode[] = ['light', 'dark'];

const SOFT_PAIRS: [string, string][] = [
  ['warn', 'warn-soft'],
  ['crit', 'crit-soft'],
  ['ok', 'ok-soft'],
];

function rgbOf(t: Tokens, key: string): Rgb {
  const v = t[key];
  if (!v) throw new Error(`Token --${key} fehlt`);
  return parseHex(v);
}

describe('Paletten', () => {
  it('sind alle vorhanden', () => {
    expect(Object.keys(palettes).sort()).toEqual([...NAMES].sort());
  });

  for (const name of NAMES) {
    for (const mode of MODES) {
      describe(`${name} (${mode})`, () => {
        const t = palettes[name]?.[mode] ?? {};
        const check = (fg: string, bg: string, text = fg) => {
          const ratio = contrast(rgbOf(t, fg), rgbOf(t, bg));
          expect(ratio, `${text} auf ${bg}: ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
        };

        it('fg und muted lesbar auf bg, surface und surface-2', () => {
          for (const fg of ['fg', 'muted'])
            for (const bg of ['bg', 'surface', 'surface-2']) check(fg, bg);
        });

        it('on-accent lesbar auf accent', () => check('on-accent', 'accent'));

        it('accent lesbar als Textlink auf bg, surface und surface-2', () => {
          for (const bg of ['bg', 'surface', 'surface-2']) check('accent', bg);
        });

        it('warn, crit, ok lesbar auf der -soft-Fläche und auf surface', () => {
          for (const [fg, soft] of SOFT_PAIRS) {
            check(fg, soft);
            check(fg, 'surface');
          }
        });

        it('Text bleibt auf den Effekt-Farben lesbar (30 % --fx-1 … --fx-6 auf bg)', () => {
          const bg = rgbOf(t, 'bg');
          const fx = Object.keys(t).filter((k) => /^fx-\d$/.test(k));
          for (const tint of fx) {
            const worst = mix(bg, rgbOf(t, tint), 0.3);
            for (const fg of ['fg', 'muted']) {
              const ratio = contrast(rgbOf(t, fg), worst);
              expect(
                ratio,
                `${fg} auf bg+30 % ${tint}: ${ratio.toFixed(2)}:1`,
              ).toBeGreaterThanOrEqual(4.5);
            }
          }
        });

        it('Text bleibt auf dem stärksten Verlaufston lesbar (20 % accent-brand oder accent2)', () => {
          const bg = rgbOf(t, 'bg');
          for (const tint of ['accent-brand', 'accent2', 'accent']) {
            const worst = mix(bg, rgbOf(t, tint), 0.2);
            for (const fg of ['fg', 'muted']) {
              const ratio = contrast(rgbOf(t, fg), worst);
              expect(ratio, `${fg} auf bg+${tint}: ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(
                4.5,
              );
            }
          }
        });
      });
    }
  }
});

describe('Standard', () => {
  it('Werte des Standards sind unverändert (Hell)', () => {
    const t = palettes.psng?.light ?? {};
    expect(t.bg).toBe('#f7f5f3');
    expect(t.accent).toBe('#b03a5e');
    expect(t['accent-brand']).toBe('#c94a6e');
  });
});

describe('Fallback ohne light-dark()', () => {
  const fallback = tokensCss.slice(tokensCss.indexOf('@supports not (color: light-dark('));
  const values = (sel: RegExp): Tokens => {
    const body = fallback.match(sel)?.[1] ?? '';
    return Object.fromEntries(
      [...body.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map((d) => [
        d[1] ?? '',
        (d[2] ?? '').trim(),
      ]),
    );
  };
  const light = values(/:root,\s*:root\[data-palette\]\s*\{([^}]*)\}/);
  const dark = values(
    /:root\[data-theme='dark'\],\s*:root\[data-palette\]\[data-theme='dark'\]\s*\{([^}]*)\}/,
  );

  it('enthält den Standard „psng“ mit denselben Werten wie light-dark()', () => {
    const psng = palettes['psng'];
    expect(psng).toBeDefined();
    for (const [key, v] of Object.entries(psng?.light ?? {})) expect(light[key], key).toBe(v);
    for (const [key, v] of Object.entries(psng?.dark ?? {})) expect(dark[key], key).toBe(v);
  });
});
