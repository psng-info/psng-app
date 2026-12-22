import {
  BookOpen,
  ChartGantt,
  Handshake,
  ListChecks,
  Mic,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { View } from './router';

export interface NavItem {
  view: View;
  label: string;
  icon: LucideIcon;
  /** Kürzere Beschriftung für die schmale Tab-Leiste. */
  tabLabel?: string;
  hrOnly?: boolean;
  bpsaOnly?: boolean;
  koordinationOnly?: boolean;
}

/** Reihenfolge der Navigation, in Seitenleiste und Tab-Leiste gleich. */
export const NAV: NavItem[] = [
  { view: 'todos', label: 'To-dos', icon: ListChecks },
  { view: 'talks', label: 'Talks', icon: Mic },
  {
    view: 'kandidaten',
    label: 'Kandidat:innen',
    tabLabel: 'Bewerbende',
    icon: Users,
    hrOnly: true,
  },
  { view: 'bpsa', label: 'BPSA', icon: Handshake, bpsaOnly: true },
  { view: 'timeline', label: 'Timeline', icon: ChartGantt, koordinationOnly: true },
];

export function visibleNav(isHr: boolean, isBpsa: boolean, isKoordination: boolean): NavItem[] {
  return NAV.filter(
    (t) =>
      (isHr || !t.hrOnly) && (isBpsa || !t.bpsaOnly) && (isKoordination || !t.koordinationOnly),
  );
}

/** Seiten unten in der Seitenleiste und im „Mehr“-Sheet, für alle sichtbar. */
export const FOOTER_NAV: NavItem[] = [
  { view: 'hilfe', label: 'Quellen und Hilfe', icon: BookOpen },
  { view: 'einstellungen', label: 'Einstellungen', icon: Settings },
];

/** In der Tab-Leiste stehen höchstens vier Ansichten plus „Mehr“, der Rest wandert ins „Mehr“-Sheet. */
export const TAB_LIMIT = 4;
