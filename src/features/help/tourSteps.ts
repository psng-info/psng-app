import {
  BookOpen,
  Check,
  Filter,
  Hand,
  ListChecks,
  Mic,
  PanelRight,
  Plus,
  Settings,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react';

export interface TourStep {
  id: string;
  title: string;
  text: string;
  icon: LucideIcon;
  /** Hash, zu dem die App bei diesem Schritt im Hintergrund wechselt. */
  hash: string;
  /** CSS-Selektor des hervorgehobenen Elements. Fehlt es (Rolle, mobil), läuft der Schritt ohne Spotlight. */
  target?: string;
  /** Schritt nur für Leute mit dieser Rolle. */
  role?: 'hr';
}

/** Die Schritte der geführten Tour. Ziele über `data-tour` oder stabile aria-Labels. */
export const TOUR_STEPS: TourStep[] = [
  {
    id: 'willkommen',
    title: 'Willkommen',
    text: 'Ein Ort für To-dos, Talks und Kandidat:innen des PSNG-Kernteams. Die App liest und schreibt direkt in die Google Sheets. Die Sheets bleiben die Quelle.',
    icon: Hand,
    hash: '#/todos',
  },
  {
    id: 'meine',
    title: 'Meine To-dos',
    text: 'Hier beginnt jeder Besuch. Du siehst, wofür du Owner bist, nach Fälligkeit sortiert. Jedes To-do hat eine verantwortliche Person (Spalte Owner im Sheet), ohne Owner liegt es bei der Koordination.',
    icon: UserRound,
    hash: '#/todos',
    target: '[data-tour="nav-todos"]',
  },
  {
    id: 'scope',
    title: 'Meine oder Alle',
    text: '„Meine“ zeigt nur deine To-dos, „Alle“ das ganze Team mit Ziel-Fortschritt und Filtern.',
    icon: ListChecks,
    hash: '#/todos',
    target: 'nav[aria-label="Ansicht der To-dos"]',
  },
  {
    id: 'schnellfilter',
    title: 'Schnellfilter',
    text: 'Jede Zahl in der Zeile ist ein Schalter: überfällig, diese Woche, wartet, ohne Owner. Ein zweiter Klick hebt den Filter auf.',
    icon: Filter,
    hash: '#/todos/alle',
    target: '[role="group"][aria-label="Schnellfilter"]',
  },
  {
    id: 'abhaken',
    title: 'Abhaken mit Rückgängig',
    text: 'Der Kreis vor der Zeile hakt ab. Die App schreibt sofort ins Sheet. Unten erscheint ein Hinweis mit „Rückgängig“, falls es ein Versehen war.',
    icon: Check,
    hash: '#/todos/alle',
    target: '[aria-label^="Als erledigt markieren"]',
  },
  {
    id: 'detail',
    title: 'Notiz und Owner im Detail',
    text: 'Ein Klick auf die Zeile öffnet die Details: Notiz schreiben, Owner setzen, alle Angaben lesen. Am Handy öffnet sich dafür ein Sheet.',
    icon: PanelRight,
    hash: '#/todos/alle',
    target: 'aside[aria-label="Detail"]',
  },
  {
    id: 'neu',
    title: 'Neues To-do und Tastenkürzel',
    text: 'Oben rechts legst du ein neues To-do an, am Desktop auch mit der Taste n. Mit ? siehst du alle Tastenkürzel, zum Beispiel j und k zum Wechseln und x zum Abhaken.',
    icon: Plus,
    hash: '#/todos/alle',
    target: 'button[aria-label="Tastenkürzel anzeigen"]',
  },
  {
    id: 'talks',
    title: 'Talks',
    text: 'Oben der nächste Talk und was als Nächstes zu tun ist. Jeder Talk hat einen Ablauf in Schritten mit Owner und Fälligkeit. Den Talk-Bericht füllst du direkt in der App aus.',
    icon: Mic,
    hash: '#/talks',
    target: '[data-tour="nav-talks"]',
  },
  {
    id: 'kandidaten',
    title: 'Kandidat:innen',
    text: 'Pipeline, Handlungsbedarf und Checkliste je Person. Kontaktdaten erscheinen nur auf Klick. Dieser Bereich ist nur für die Rolle HR sichtbar.',
    icon: Users,
    hash: '#/kandidaten',
    target: '[data-tour="nav-kandidaten"]',
    role: 'hr',
  },
  {
    id: 'quellen',
    title: 'Quellen und Hilfe',
    text: 'Alle Sheets, Formulare und Dokumente mit Direktlinks, dazu die ausführliche Erklärung der App.',
    icon: BookOpen,
    hash: '#/hilfe',
    target: '[data-tour="nav-hilfe"]',
  },
  {
    id: 'einstellungen',
    title: 'Einstellungen',
    text: 'Hier stellst du Hell oder Dunkel ein, schaltest das Mood-Meter an oder aus und startest diese Tour erneut.',
    icon: Settings,
    hash: '#/einstellungen',
    target: '[data-tour="nav-einstellungen"]',
  },
];
