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
  const parts = n.split(' ');
  if (parts.length < 2) return undefined;
  const last = parts[parts.length - 1];
  const hits = Object.entries(SPEAKER_PHOTOS).filter(([k]) => k.split(' ').pop() === last);
  return hits.length === 1 ? hits[0]?.[1] : undefined;
}
