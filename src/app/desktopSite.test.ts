import { describe, expect, it } from 'vitest';
import { desktopSiteFactor, scaleCss } from './desktopSite';

const phone = { pageWidth: 980, screenWidth: 392, screenHeight: 850, touch: true };

describe('desktopSiteFactor', () => {
  it('Handy in Desktop-Ansicht: Verhältnis von Seite zu Bildschirm', () => {
    expect(desktopSiteFactor(phone)).toBe(2.5);
  });
  it('sonst 1: normale Ansicht, Querformat, Tablet, Computer', () => {
    expect(desktopSiteFactor({ ...phone, pageWidth: 392 })).toBe(1);
    expect(desktopSiteFactor({ ...phone, screenWidth: 850, screenHeight: 392 })).toBe(1);
    expect(desktopSiteFactor({ ...phone, screenWidth: 768, screenHeight: 1024 })).toBe(1);
    expect(desktopSiteFactor({ ...phone, touch: false })).toBe(1);
  });
});

describe('scaleCss', () => {
  it('vergrößert Pixel, auch negative und in calc()', () => {
    expect(scaleCss('.a{margin:-1px .5px;width:calc(100% - 24px)}', 2)).toContain(
      '.a{margin:-2px 1px;width:calc(100% - 48px)}',
    );
  });
  it('lässt rounded-full rund', () => {
    const css = '.rounded-full{border-radius:3.35544e+07px}';
    expect(scaleCss(css, 2)).toContain(css);
  });
  it('verschiebt Media Queries, lässt rem und dvh in Regeln stehen', () => {
    const css = scaleCss('@media (width >= 40rem){.a{padding:1rem;height:85dvh}}', 2);
    expect(css).toContain('@media (width >= 80rem){.a{padding:1rem;height:85dvh}}');
    expect(css).toContain('html{font-size:32px}');
  });
  it('fasst Klassennamen mit px nicht an', () => {
    const name = '.text-\\[13px\\],.w-\\[calc\\(100\\%-24px\\)\\]';
    expect(scaleCss(`${name}{font-size:13px}`, 2)).toContain(`${name}{font-size:26px}`);
  });
});
