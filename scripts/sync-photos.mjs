// Kopiert Team- und Speaker-Fotos aus dem Repo psng.info (öffentliche Fotos) nach public/people
// und schreibt src/app/photos.ts. Aufruf: node scripts/sync-photos.mjs [Pfad zu psng.info]
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const src = resolve(process.argv[2] ?? '/Users/lenne/Documents/Github/psng.info');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const content = join(src, 'src/content');

// Gleiche Regeln wie norm() in src/domain/text.ts.
const norm = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ​-‏‪-‮]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[-‐-―−]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const unquote = (v) => v.trim().replace(/^["']|["']$/g, '');
const dirs = (p) =>
  existsSync(p)
    ? readdirSync(p, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name)
    : [];

const team = {};
const speaker = {};
mkdirSync(join(root, 'public/people/team'), { recursive: true });
mkdirSync(join(root, 'public/people/speaker'), { recursive: true });

for (const key of dirs(join(content, 'team'))) {
  const photo = join(content, 'team', key, 'photo.webp');
  const yaml = join(content, 'team', key, 'member.yaml');
  if (!existsSync(photo) || !existsSync(yaml)) continue;
  const m = readFileSync(yaml, 'utf8').match(/^name:\s*(.+)$/m);
  if (!m) continue;
  copyFileSync(photo, join(root, 'public/people/team', `${key}.webp`));
  const path = `/people/team/${key}.webp`;
  const full = norm(unquote(m[1]));
  team[full] = path;
  const first = full.split(' ')[0];
  if (first && !(first in team)) team[first] = path;
}

for (const dir of dirs(join(content, 'events'))) {
  const photo = join(content, 'events', dir, 'speaker.webp');
  const yaml = join(content, 'events', dir, 'event.yaml');
  if (!existsSync(photo) || !existsSync(yaml)) continue;
  const m = readFileSync(yaml, 'utf8').match(/^title:\s*\n\s+de:\s*(?:Lecture|Talk) mit (.+)$/m);
  const slug = dir.replace(/^(lecture|talk)-/, '');
  // Titel „Lecture mit Max Wolff“; sonst (freier Titel) der Name aus dem Ordnernamen.
  const raw = m ? unquote(m[1]) : slug.replace(/-/g, ' ');
  const name = raw.replace(/^(Dr\.|med\.|Prof\.|\s)+/gi, '').replace(/,.*$/, '');
  copyFileSync(photo, join(root, 'public/people/speaker', `${slug}.webp`));
  speaker[norm(name)] = `/people/speaker/${slug}.webp`;
}

// Speaker-Fotos, die auf psng.info nicht neben der Veranstaltung liegen, sondern in src/assets.
const EXTRA = { 'torsten passie': 'Torsten-Passie.webp' };
for (const [name, file] of Object.entries(EXTRA)) {
  const photo = join(src, 'src/assets', file);
  if (!existsSync(photo) || name in speaker) continue;
  const slug = name.replace(/ /g, '-');
  copyFileSync(photo, join(root, 'public/people/speaker', `${slug}.webp`));
  speaker[name] = `/people/speaker/${slug}.webp`;
}

// Von Hand abgelegte Fotos (z. B. aus dem alten Desktop, nicht auf psng.info): public/people/speaker/<name>.jpg.
for (const file of readdirSync(join(root, 'public/people/speaker'))) {
  if (!file.endsWith('.jpg')) continue;
  const name = file.replace(/\.jpg$/, '').replace(/-/g, ' ');
  if (!(name in speaker)) speaker[name] = `/people/speaker/${file}`;
}

const obj = (o) =>
  Object.entries(o)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `  '${k}': '${v}',\n`)
    .join('');
writeFileSync(
  join(root, 'src/app/photos.ts'),
  `// Erzeugt von scripts/sync-photos.mjs, nicht von Hand ändern.\n` +
    `// Schlüssel sind normalisiert (klein, ohne Akzente), siehe norm() in src/domain/text.ts.\n\n` +
    `export const TEAM_PHOTOS: Record<string, string> = {\n${obj(team)}};\n\n` +
    `export const SPEAKER_PHOTOS: Record<string, string> = {\n${obj(speaker)}};\n`,
);
console.log(`Team: ${Object.keys(team).length} Schlüssel, Speaker: ${Object.keys(speaker).length}`);
