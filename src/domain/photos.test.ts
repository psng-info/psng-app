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
  it('findet über eindeutigen Nachnamen, wenn der volle Name fehlt', () => {
    expect(speakerPhoto('Maximilian Wolff')).toBe('/people/speaker/max-wolff.webp');
    expect(speakerPhoto('Dr. Max Wolff')).toBe('/people/speaker/max-wolff.webp');
  });
  it('liefert undefined für Unbekannte', () => {
    expect(speakerPhoto('Anna Unbekannt')).toBeUndefined();
    expect(speakerPhoto('Max')).toBeUndefined();
    expect(speakerPhoto(undefined)).toBeUndefined();
  });
  it('findet Speaker aus dem Sheet trotz Abweichungen', () => {
    expect(speakerPhoto('Max Wollf')).toBe('/people/speaker/max-wolff.webp');
    expect(speakerPhoto('Miguel Estefano')).toBe('/people/speaker/miguel-mora-vera.webp');
    expect(speakerPhoto('Timo T. Schmidt')).toBe('/people/speaker/timo-schmidt.webp');
    expect(speakerPhoto('Torsten Passie')).toBe('/people/speaker/torsten-passie.webp');
    expect(speakerPhoto('Martha Nari Havenith')).toBeUndefined();
    expect(speakerPhoto('Dario')).toBeUndefined();
  });
});
