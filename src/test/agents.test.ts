/// <reference types="node" />
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isLegacyMeine, parseHash } from '@/app/router';
import { PALETTES } from '@/app/theme';
import { SHEET_IDS, TABS } from '@/data/config';
import { AI_MODELS } from '@/domain/ai/plan';
import { ROLES } from '@/domain/people';

/*
 * Vergleicht AGENTS.md (Projektregeln) mit dem Code. Rot heißt: Die Datei ist veraltet.
 * Dann AGENTS.md im selben PR anpassen, nicht diesen Test.
 */

const ROOT = process.cwd();
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8');
const doc = read('AGENTS.md');
const missing = (wanted: readonly string[], text = doc) => wanted.filter((w) => !text.includes(w));
const all = (re: RegExp, text = doc) => [...text.matchAll(re)].map((m) => m[1] ?? '');
/** Die Zeilen, die mit diesem Text beginnen (nach Einrückung). */
const linesWith = (start: string) =>
  doc
    .split('\n')
    .filter((l) => l.trim().startsWith(start))
    .join('\n');

describe('AGENTS.md passt zum Code', () => {
  it('CLAUDE.md und GEMINI.md verweisen nur auf AGENTS.md', () => {
    expect(read('CLAUDE.md').trim()).toBe('@AGENTS.md');
    expect(read('GEMINI.md').trim()).toBe('@./AGENTS.md');
  });

  it('nennt jede Route, und jede genannte Route gibt es', () => {
    const type = /export type View =([^;]+);/.exec(read('src/app/router.ts'))?.[1] ?? '';
    const views = all(/'([a-z]+)'/g, type);
    expect(views.length).toBeGreaterThan(5);
    const routing = linesWith('- **Routing:**');
    const named = new Set(all(/`#\/([a-z]+)/g, routing));
    expect(views.filter((v) => !named.has(v))).toEqual([]);
    const unknown = [...new Set(all(/`#\/([a-z]+)/g))].filter(
      (v) => parseHash(`#/${v}`).view !== v && !isLegacyMeine(`#/${v}`),
    );
    expect(unknown).toEqual([]);
  });

  it('nennt jede Rolle', () => {
    expect(
      missing(
        ROLES.map((r) => `\`${r}\``),
        linesWith('- Rollen:'),
      ),
    ).toEqual([]);
  });

  it('nennt jedes Sheet und jeden Tab in der Tabelle, ohne veraltete IDs', () => {
    const table = linesWith('|');
    expect(missing([...Object.values(SHEET_IDS), ...Object.values(TABS)], table)).toEqual([]);
    const ids = new Set<string>(Object.values(SHEET_IDS));
    expect(all(/`([\w-]{40,})`/g, table).filter((id) => !ids.has(id))).toEqual([]);
  });

  it('nennt jedes Theme', () => {
    const themes = PALETTES.map((p) => (p.value === 'psng' ? '`psng`' : p.label));
    expect(missing(themes, linesWith('- **Themes:**'))).toEqual([]);
  });

  it('nennt die KI-Modelle', () => {
    const models = new Set<string>(Object.values(AI_MODELS));
    expect(missing([...models])).toEqual([]);
    expect(all(/`(claude-[a-z]+-[\d-]+)`/g).filter((m) => !models.has(m))).toEqual([]);
  });

  it('nennt jeden Befehl, und jeder genannte Befehl existiert', () => {
    const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
    const scripts = Object.keys(pkg.scripts);
    const named = new Set([...all(/`npm run ([\w:-]+)/g), ...all(/`npm (test)`/g)]);
    expect(scripts.filter((s) => !named.has(s))).toEqual([]);
    expect([...named].filter((s) => !scripts.includes(s))).toEqual([]);
  });

  it('nennt jeden Feature-Ordner', () => {
    const line = linesWith('- `src/features/`');
    const dirs = readdirSync(join(ROOT, 'src/features'), { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name);
    expect(dirs.filter((d) => !new RegExp(`\\b${d}\\b`).test(line))).toEqual([]);
  });

  it('genannte Dateien, Ordner und ADRs gibt es', () => {
    const paths = all(/`((?:src|docs|api|public|tests|e2e)\/[\w./-]*)`/g)
      // Die alte Referenz liegt nur lokal.
      .filter((p) => !p.startsWith('docs/reference/'));
    expect(paths.length).toBeGreaterThan(10);
    expect(paths.filter((p) => !existsSync(join(ROOT, p)))).toEqual([]);
    const adrs = readdirSync(join(ROOT, 'docs/decisions')).map((f) => f.slice(0, 4));
    expect(all(/ADR (\d{4})/g).filter((n) => !adrs.includes(n))).toEqual([]);
  });
});
