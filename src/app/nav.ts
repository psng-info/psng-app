import { Handshake, Inbox, ListChecks, Mic, Users, type LucideIcon } from 'lucide-react';
import type { View } from './router';

export interface NavItem {
  view: View;
  label: string;
  icon: LucideIcon;
  hrOnly?: boolean;
  bpsaOnly?: boolean;
}

/** Reihenfolge der Navigation, in Seitenleiste und Tab-Leiste gleich. */
export const NAV: NavItem[] = [
  { view: 'meine', label: 'Meine', icon: Inbox },
  { view: 'talks', label: 'Talks', icon: Mic },
  { view: 'todos', label: 'To-dos', icon: ListChecks },
  { view: 'kandidaten', label: 'Kandidat:innen', icon: Users, hrOnly: true },
  { view: 'bpsa', label: 'BPSA', icon: Handshake, bpsaOnly: true },
];

export function visibleNav(isHr: boolean, isBpsa: boolean): NavItem[] {
  return NAV.filter((t) => (isHr || !t.hrOnly) && (isBpsa || !t.bpsaOnly));
}
