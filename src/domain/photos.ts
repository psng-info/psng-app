import { SPEAKER_PHOTOS, TEAM_PHOTOS } from '@/app/photos';
import { norm } from './text';

/** Foto-Pfad eines Teammitglieds: erst voller Name, dann Vorname. Ohne Foto `undefined`. */
export function teamPhoto(name: string | null | undefined): string | undefined {
  const n = norm(name);
  if (!n) return undefined;
  return TEAM_PHOTOS[n] ?? TEAM_PHOTOS[n.split(' ')[0] ?? ''];
}

/**
 * Foto-Pfad einer Speaker:in: erst voller Name, sonst Nachname, wenn er unter den Fotos eindeutig ist
 * (tolerant gegen zusätzliche Vornamen). Ohne Foto `undefined`.
 */
export function speakerPhoto(name: string | null | undefined): string | undefined {
  const n = norm(name);
  if (!n) return undefined;
  const exact = SPEAKER_PHOTOS[n];
  if (exact) return exact;
  const parts = n.replace(/\./g, ' ').split(' ').filter((w) => w.length >= 3);
  if (n.split(' ').length < 2) return undefined;
  // Nachname zuerst (tolerant gegen zusätzliche Vornamen), dann jedes andere Wort (Tippfehler im
  // Nachnamen wie „Wollf“, zweiter Vorname wie „Miguel Estefano“). Nur eindeutige Treffer zählen.
  const candidates = [parts[parts.length - 1], ...parts.slice(0, -1)];
  for (const word of candidates) {
    const hits = Object.entries(SPEAKER_PHOTOS).filter(([k]) => k.split(' ').includes(word ?? ''));
    if (hits.length === 1) return hits[0]?.[1];
  }
  return undefined;
}
