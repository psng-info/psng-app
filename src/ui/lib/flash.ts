const prefersReducedMotion = (): boolean =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Hebt ein Element kurz hervor (Ring in --accent-brand, ca. 600 ms) und holt es in Sicht.
 * Bei prefers-reduced-motion nur der Rahmen, ohne Bewegung.
 */
export function flashElement(el: HTMLElement | null | undefined): void {
  if (!el) return;
  el.scrollIntoView?.({ block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  el.classList.remove('detail-flash');
  // Reflow, damit die Animation bei schnellem zweiten Klick neu startet.
  void el.offsetWidth;
  el.classList.add('detail-flash');
  window.setTimeout(() => el.classList.remove('detail-flash'), 650);
}
