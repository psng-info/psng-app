import { describe, expect, it } from 'vitest';
import { speakerPhoto, teamPhoto } from './photos';

describe('teamPhoto', () => {
  it('findet über vollen Namen, Vornamen, ohne Groß/klein', () => {
    expect(teamPhoto('Ivana Sterr')).toBe('/people/team/ivana.webp');
    expect(teamPhoto('IVANA')).toBe('/people/team/ivana.webp');
    expect(teamPhoto('Meta Laubinger')).toBe('/people/team/meta.webp');
  });
  it('liefert undefined ohne Foto oder ohne Namen', () => {
    expect(teamPhoto('Antonia')).toBeUndefined();
    expect(teamPhoto('')).toBeUndefined();
    expect(teamPhoto(null)).toBeUndefined();
  });
});

describe('speakerPhoto', () => {
  it('findet nach Namen', () => {
    expect(speakerPhoto('Max Wolff')).toBe('/people/speaker/max-wolff.webp');
  });
  it('liefert undefined für Unbekannte', () => {
    expect(speakerPhoto('Max')).toBeUndefined();
    expect(speakerPhoto(undefined)).toBeUndefined();
  });
});
