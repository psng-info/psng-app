/** Bereiche der Timeline in fester Reihenfolge. „Lectures“ kommt aus dem Lecture-Sheet, der Rest aus dem Tab Timeline. */
export const LANES = [
  'Events',
  'Lectures',
  'HR',
  'Rollen',
  'Struktur',
  'Verein',
  'Finanzen',
  'Network',
  'Website und IT',
  'Team Dynamics',
] as const;
export type Lane = (typeof LANES)[number];

/** Zuerst ausgeblendet: nur Themen aus dem Team, heikler als der Rest. */
export const HIDDEN_LANES: readonly Lane[] = ['Team Dynamics'];

export const TIMELINE_STATUS = ['umgesetzt', 'geplant', 'offen'] as const;
export type TimelineStatus = (typeof TIMELINE_STATUS)[number];

export interface TimelineItem {
  /** `TL01` aus dem Sheet, bei Lectures der Talk-Schlüssel. */
  id: string;
  lane: Lane;
  start: Date;
  /** Letzter Tag eines Zeitraums, sonst null. */
  end: Date | null;
  /** Bei `Monat` ist der Tag bedeutungslos, die Anzeige zeigt nur Monat und Jahr. */
  precision: 'Tag' | 'Monat';
  title: string;
  status: TimelineStatus;
  size: 1 | 2 | 3;
  source: string;
  link: string;
  note: string;
  /** Aus dem Lecture-Sheet (dann führt das Detail zu `#/talks/<id>`). */
  isTalk: boolean;
  /** BPSA-Talk (Spalte Reihe), bekommt eine eigene Markierung. */
  isBpsa: boolean;
  /** Spalte `Weg`: möglicher künftiger Weg, leer = keiner. */
  path: string;
}

/** Zeile, die nicht gezeigt werden kann. `row` ist die Zeile im Sheet (1 = Kopfzeile). */
export interface TimelineIssue {
  row: number;
  id: string;
  problem: string;
}

export interface ParsedTimeline {
  items: TimelineItem[];
  issues: TimelineIssue[];
}

export type Period = 'alles' | 'rueckblick' | 'ausblick';

export interface TimelineFilters {
  lanes: ReadonlySet<Lane>;
  status: ReadonlySet<TimelineStatus>;
  period: Period;
}

export interface AxisMonth {
  /** `2027-01` */
  key: string;
  date: Date;
  x: number;
  width: number;
}

export interface Axis {
  /** Erster Tag des ersten Monats. */
  start: Date;
  /** Erster Tag nach dem letzten Monat. */
  end: Date;
  width: number;
  months: AxisMonth[];
  /** Position eines Tages in px, begrenzt auf 0 bis `width`. */
  x: (d: Date) => number;
}

export interface PlacedItem {
  item: TimelineItem;
  /** Mitte der Form (bei Zeiträumen der Anfang) in px. */
  x: number;
  /** Breite des Balkens bei Zeiträumen, sonst 0. */
  barWidth: number;
  /** Zeile innerhalb des Bereichs, 0 = oberste. */
  level: number;
  /** Beschriftung rechts oder (am rechten Rand) links von der Form. */
  side: 'right' | 'left';
  labelWidth: number;
}

export interface LaneLayout {
  lane: Lane;
  placed: PlacedItem[];
  levels: number;
}

export interface MonthLoad {
  key: string;
  date: Date;
  /** Summe der Größen aller offenen und geplanten Punkte (ohne Lectures). */
  total: number;
  count: number;
  /** `total` erreicht `TIGHT_FROM`. */
  tight: boolean;
}

/** Ab dieser Summe gilt ein Monat als Engpass. */
export const TIGHT_FROM = 3;

/** Ein möglicher Weg aus der Spalte `Weg`, keine Planung. */
export interface TimelinePath {
  name: string;
  items: TimelineItem[];
}

export interface PlacedPath {
  name: string;
  placed: PlacedItem[];
  levels: number;
  /** Abstand von oben und Höhe in px, inklusive Überschrift. */
  y: number;
  height: number;
}

export interface PathLayout {
  axis: Axis;
  lanes: PlacedPath[];
  height: number;
}
