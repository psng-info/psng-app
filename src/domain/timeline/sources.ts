/** Ein Stück Text, mit `href` als Link. */
export interface LinkPart {
  text: string;
  href: string | null;
}

/** Ziele für Quellen, zu denen im Sheet kein eigener Link steht. */
export interface SourceDefaults {
  meetings: string;
  wiki: string;
  lectures: string;
}

const isUrl = (s: string): boolean => /^https?:\/\//i.test(s);

/** Trennt nur an Kommas neben einer Protokollnummer, „Wiki, Finanzen“ bleibt eine Quelle. */
const splitSource = (source: string): string[] =>
  source.split(/,\s*(?=#\d)|(?<=#\d+),\s*/).filter(Boolean);

function defaultHref(source: string, defaults: SourceDefaults): string | null {
  if (/^#\d+/.test(source)) return defaults.meetings;
  if (/^wiki\b/i.test(source)) return defaults.wiki;
  if (/^lectures?-sheet$/i.test(source)) return defaults.lectures;
  return null;
}

/**
 * Quellen eines Punkts mit Ziel. Mehrere Links in der Spalte `Link` stehen durch Leerzeichen
 * getrennt in derselben Reihenfolge wie die Quellen. Übrige Links heißen „Link“.
 */
export function sourceLinks(source: string, link: string, defaults: SourceDefaults): LinkPart[] {
  const urls = link.split(/\s+/).filter(isUrl);
  const parts = splitSource(source.trim()).map((s, i) => ({
    text: s.replace(/^#(\d+)/, 'Meeting-Protokoll #$1'),
    href: urls[i] ?? defaultHref(s, defaults),
  }));
  return [...parts, ...urls.slice(parts.length).map((href) => ({ text: 'Link', href }))];
}

/** Zerlegt Freitext: Webadressen, To-dos (T52) und Talks (L012) werden zu Links. */
export function textLinks(text: string): LinkPart[] {
  return text
    .split(/(https?:\/\/[^\s<>"]*[^\s<>".,;:!?)]|\b[TL]\d{2,}\b)/)
    .filter(Boolean)
    .map((part) => {
      if (isUrl(part)) return { text: part, href: part };
      if (/^T\d{2,}$/.test(part)) return { text: part, href: `#/todos/alle/${part}` };
      if (/^L\d{2,}$/.test(part)) return { text: part, href: `#/talks/${part}` };
      return { text: part, href: null };
    });
}
