import { useEffect, useRef, useState } from 'react';
import type { Axis } from '@/domain/timeline';

/** Ab dieser Breite passen die Monatsinitialen, darunter nur Quartale. */
const MONTH_MIN = 26;

export function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1000);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry && entry.contentRect.width > 0) setWidth(entry.contentRect.width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

export function tickLabel(month: Axis['months'][number]): string {
  if (month.width >= MONTH_MIN) {
    return month.date.toLocaleDateString('de-DE', { month: 'narrow' });
  }
  const m = month.date.getMonth();
  return m % 3 === 0 && month.width * 3 >= MONTH_MIN ? `Q${m / 3 + 1}` : '';
}

export function yearSpans(axis: Axis): { year: number; x: number; width: number }[] {
  const spans: { year: number; x: number; width: number }[] = [];
  for (const m of axis.months) {
    const year = m.date.getFullYear();
    const last = spans.at(-1);
    if (last?.year === year) last.width += m.width;
    else spans.push({ year, x: m.x, width: m.width });
  }
  return spans;
}
