import { SPEAKER_PHOTOS, TEAM_PHOTOS } from '@/app/photos';
import { norm } from './text';

/** Foto-Pfad eines Teammitglieds: erst voller Name, dann Vorname. Ohne Foto `undefined`. */
export function teamPhoto(name: string | null | undefined): string | undefined {
  const n = norm(name);
  if (!n) return undefined;
  return TEAM_PHOTOS[n] ?? TEAM_PHOTOS[n.split(' ')[0] ?? ''];
}

/** Foto-Pfad einer Speaker:in nach vollem Namen. Ohne Foto `undefined`. */
export function speakerPhoto(name: string | null | undefined): string | undefined {
  const n = norm(name);
  return n ? SPEAKER_PHOTOS[n] : undefined;
}
