import { norm } from '@/domain/text';

const TITLES = /\b(prof|dr|med|phil|rer|nat|pd|habil|msc|bsc|ma|ba|dipl|psych|phd)\b\.?/g;

/** Name ohne akademische Titel, nur Buchstaben und einfache Leerzeichen (Vergleichsform). */
export function nn(name: string | null | undefined): string {
  return norm(name)
    .replace(TITLES, ' ')
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Gleicher Name nach `nn`, oder beide mehrteilig mit gleichem Nachnamen und gleichem Vornamen-Anfangsbuchstaben. */
export function nameMatch(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = nn(a);
  const y = nn(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const xs = x.split(' ');
  const ys = y.split(' ');
  return (
    xs.length > 1 &&
    ys.length > 1 &&
    xs[xs.length - 1] === ys[ys.length - 1] &&
    xs[0]?.[0] === ys[0]?.[0]
  );
}

/** Speaker-Zelle in einzelne Namen trennen: `,` `&` `/` „und“ „and“. */
export function splitNames(cell: string | null | undefined): string[] {
  return String(cell ?? '')
    .split(/,|&|\/|\bund\b|\band\b/)
    .map((x) => x.trim())
    .filter(Boolean);
}
