import {
  BookOpen,
  Check,
  Filter,
  Hand,
  Layers,
  Rows3,
  ListChecks,
  ChartColumn,
  ClipboardList,
  Eye,
  Gauge,
  ListFilter,
  Mic,
  Pencil,
  Target,
  TriangleAlert,
  UserPen,
  PanelRight,
  Plus,
  MessageSquareText,
  Settings,
  UserRound,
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
  /** Block, zu dem der Schritt gehört (Fortschrittsanzeige und „Block überspringen“). */
  block: TourBlock;
  /**
   * Der Schritt braucht ein offenes Detail. Die Tour öffnet dann die erste Zeile der Liste und
   * schließt sie beim nächsten Schritt ohne `open` wieder. Nur am Desktop (Detail als Seitenspalte).
   */
  open?: 'talk' | 'person';
  /** Schritt nur, wenn das Mood-Meter an ist. */
  needsMood?: boolean;
  /**
   * Fassung für Handy und Touch (schmaler Bildschirm oder Finger statt Maus): ohne Tastenkürzel,
   * mit Tipp-Anleitung. `target: null` lässt das Ziel weg, der Schritt erscheint dann mittig.
   */
  mobile?: { title?: string; text?: string; target?: string | null };
}

export type TourBlock = 'start' | 'todos' | 'talks' | 'kandidaten' | 'ende';

export const BLOCK_LABEL: Record<TourBlock, string> = {
  start: 'Einstieg',
  todos: 'To-dos',
  talks: 'Talks',
  kandidaten: 'Kandidat:innen',
  ende: 'Abschluss',
};

/** Blöcke, die zu Beginn „Block überspringen“ anbieten. */
export const SKIPPABLE_BLOCKS: readonly TourBlock[] = ['todos', 'talks', 'kandidaten'];

/** Die Schritte der geführten Tour. Ziele über `data-tour` oder stabile aria-Labels. */
export const TOUR_STEPS: TourStep[] = [
  {
    id: 'willkommen',
    block: 'start',
    title: 'Willkommen',
    text: 'Ein Ort für To-dos, Talks und Kandidat:innen des PSNG-Kernteams. Die App liest und schreibt direkt in die Google Sheets. Die Sheets bleiben die Quelle.',
    icon: Hand,
    hash: '#/todos',
  },

  // To-dos
  {
    id: 'meine',
    block: 'todos',
    title: 'Meine To-dos',
    text: 'Hier beginnt jeder Besuch. Du siehst, wofür du Owner bist, nach Fälligkeit sortiert. Jedes To-do hat eine verantwortliche Person (Spalte Owner im Sheet), ohne Owner liegt es bei der Koordination.',
    icon: UserRound,
    hash: '#/todos',
    target: '[data-tour="nav-todos"]',
  },
  {
    id: 'scope',
    block: 'todos',
    title: 'Meine oder Alle',
    text: '„Meine“ zeigt nur deine To-dos, „Alle“ das ganze Team mit Filtern.',
    icon: ListChecks,
    hash: '#/todos',
    target: 'nav[aria-label="Ansicht der To-dos"]',
  },
  {
    id: 'ziele',
    block: 'todos',
    title: 'Schlüsselziele',
    text: 'Die Ziele des Quartals mit Fortschritt, in „Meine“ und „Alle“ gleich. Ein Klick auf ein Ziel zeigt alle seine To-dos, auch die von anderen. Der Fortschritt bezieht sich immer aufs ganze Ziel.',
    icon: Target,
    hash: '#/todos',
    target: '[data-tour="goals"]',
  },
  {
    id: 'schnellfilter',
    block: 'todos',
    title: 'Filter',
    text: 'Eine Zeile für alles: Status (überfällig, diese Woche, wartet, ohne Owner, Prio A, jeweils mit Zahl), Person, Bereich und zuletzt bearbeitet.',
    icon: Filter,
    hash: '#/todos/alle',
    target: '[role="group"][aria-label="Filter"]',
    mobile: {
      text: 'Tippe auf „Filter“: Status (überfällig, diese Woche, wartet, ohne Owner, Prio A, jeweils mit Zahl), Bereich, Person und zuletzt bearbeitet.',
      target: 'button[aria-controls="todo-filter"]',
    },
  },
  {
    id: 'abhaken',
    block: 'todos',
    title: 'Abhaken mit Rückgängig',
    text: 'Der Kreis vor der Zeile hakt ab. Die App schreibt sofort ins Sheet. Unten erscheint ein Hinweis mit „Rückgängig“, falls es ein Versehen war. Den Knopf gibt es auch im Rahmen, Strg/Cmd+Z geht ebenso.',
    icon: Check,
    hash: '#/todos/alle',
    target: '[aria-label^="Als erledigt markieren"]',
    mobile: {
      text: 'Tippe auf den Kreis vor der Zeile, um abzuhaken. Die App schreibt sofort ins Sheet. Unten erscheint ein Hinweis mit „Rückgängig“, falls es ein Versehen war. Den Pfeil-Knopf oben rechts gibt es auch danach noch.',
    },
  },
  {
    id: 'detail',
    block: 'todos',
    title: 'Notiz und Owner im Detail',
    text: 'Ein Klick auf die Zeile öffnet die Details: Notiz schreiben, Owner setzen, alle Angaben lesen. Am Handy öffnet sich dafür ein Sheet.',
    icon: PanelRight,
    hash: '#/todos/alle',
    target: 'aside[aria-label="Detail"]',
    mobile: { target: 'li[data-todo-id]' },
  },
  {
    id: 'neu',
    block: 'todos',
    title: 'Neues To-do und Tastenkürzel',
    text: 'Oben rechts legst du ein neues To-do an, am Desktop auch mit der Taste n. Mit ? siehst du alle Tastenkürzel, zum Beispiel j und k zum Wechseln und x zum Abhaken.',
    icon: Plus,
    hash: '#/todos/alle',
    target: 'button[aria-label="Tastenkürzel anzeigen"]',
    mobile: {
      title: 'Neues To-do',
      text: 'Mit „Neues To-do“ oben legst du ein To-do an. Danach findest du es in der Liste und kannst Owner und Notiz im Detail setzen.',
      target: '[data-tour="new-todo"]',
    },
  },

  // Talks
  {
    id: 'talks-next',
    block: 'talks',
    title: 'Nächster Talk',
    text: 'Oben steht der nächste Talk mit Datum, Ort und Fortschritt seines Ablaufs. „Details“ öffnet den Talk.',
    icon: Mic,
    hash: '#/talks',
    target: '[data-tour="talks-next"]',
  },
  {
    id: 'talks-actions',
    block: 'talks',
    title: 'Handlungsbedarf',
    text: 'Hier landen Talks, bei denen etwas fehlt oder fällig ist: überfällige Schritte, kein Owner, kein Ort oder Abstract, ein Status, der nicht passt. Ein Klick öffnet den Talk.',
    icon: TriangleAlert,
    hash: '#/talks',
    target: '[data-tour="talks-actions"]',
  },
  {
    id: 'talks-filter',
    block: 'talks',
    title: 'Schnellfilter',
    text: 'Jede Zahl ist ein Schalter, zum Beispiel anstehend oder mit überfälligen Schritten. Darunter filterst du nach Zeitraum, Reihe, Status und Owner. Ein zweiter Klick hebt den Filter auf.',
    icon: ListFilter,
    hash: '#/talks',
    target: '[role="group"][aria-label="Talks filtern"]',
  },
  {
    id: 'talks-liste',
    block: 'talks',
    title: 'Talk-Liste',
    text: 'Eine Zeile je Talk: Datum, Titel, Speaker, Fortschritt und der nächste fällige Schritt. Ein Klick öffnet den Talk, am Handy als Sheet.',
    icon: Rows3,
    hash: '#/talks',
    target: 'li[data-talk-key]',
  },
  {
    id: 'talks-striche',
    block: 'talks',
    open: 'talk',
    title: 'Ablauf in Strichen',
    text: 'Jeder Strich ist ein Schritt des Ablaufs: ausgefüllt = erledigt, blass = vor dem Talk, gelb = bald fällig, rot = überfällig, Rahmen = offen, Schraffur = nicht erfasst. Die Legende steht direkt darunter, Farbe steht nie allein.',
    icon: Layers,
    hash: '#/talks',
    target: '[data-tour="talk-striche"]',
  },
  {
    id: 'talks-owner',
    block: 'talks',
    open: 'talk',
    title: 'Owner eines Schritts setzen',
    text: 'Unter jedem Schritt steht sein Owner. Ein Klick darauf öffnet ein Sheet: Owner wählen, Status und Notiz setzen. Der Kreis vor dem Schritt hakt ihn direkt ab.',
    icon: Pencil,
    hash: '#/talks',
    target: '[data-tour="step-owner"]',
  },
  {
    id: 'talks-bericht',
    block: 'talks',
    open: 'talk',
    title: 'Talk-Bericht',
    text: 'Nach dem Talk füllst du den Bericht im Schritt „Talk-Bericht“ direkt hier aus, ohne Google-Formular. Speichern hängt eine Zeile an den Tab Talk-Berichte an.',
    icon: ClipboardList,
    hash: '#/talks',
    target: '[data-tour="talk-bericht"]',
  },
  {
    id: 'talks-zahlen',
    block: 'talks',
    title: 'Zahlen',
    text: 'Teilnehmende und YouTube-Views nach 4 Wochen je gehaltenem Talk. „fehlt“ heißt: der Wert sollte schon da sein. Ein Strich heißt: noch nicht fällig.',
    icon: ChartColumn,
    hash: '#/talks',
    target: '[data-tour="talks-numbers"]',
  },

  // Kandidat:innen (nur Rolle hr)
  {
    id: 'hr-mood',
    block: 'kandidaten',
    role: 'hr',
    needsMood: true,
    title: 'Stimmung',
    text: 'Der Tacho fasst zusammen, wie es in der Pipeline läuft. „Woran das liegt“ nennt die Gründe. In den Einstellungen lässt er sich abschalten.',
    icon: Gauge,
    hash: '#/kandidaten',
    target: '[data-tour="hr-mood"]',
  },
  {
    id: 'hr-actions',
    block: 'kandidaten',
    role: 'hr',
    title: 'Handlungsbedarf',
    text: 'Personen, bei denen etwas ansteht oder zu lange liegt, stehen zuerst. Ein Klick öffnet die Person.',
    icon: TriangleAlert,
    hash: '#/kandidaten',
    target: '[data-tour="hr-actions"]',
  },
  {
    id: 'hr-pipeline',
    block: 'kandidaten',
    role: 'hr',
    title: 'Pipeline als Filter',
    text: 'Jede Zahl ist ein Status der Pipeline. Ein Klick zeigt nur diese Personen, ein zweiter Klick hebt den Filter auf. Am Handy erreichst du Status und Buddy hinter „Filter“.',
    icon: ListFilter,
    hash: '#/kandidaten',
    target: '[data-tour="hr-pipeline"]',
  },
  {
    id: 'hr-checkliste',
    block: 'kandidaten',
    role: 'hr',
    open: 'person',
    title: 'Person und Checkliste',
    text: 'Die Checkliste zeigt, wie weit die Person im Ablauf ist. Ein Haken schreibt sofort ins Sheet.',
    icon: ClipboardList,
    hash: '#/kandidaten',
    target: '[data-tour="hr-checkliste"]',
  },
  {
    id: 'hr-status',
    block: 'kandidaten',
    role: 'hr',
    open: 'person',
    title: 'Status ändern',
    text: 'Mit „Status ändern“ setzt du die Person in der Pipeline weiter. Die App schreibt den neuen Status ins Sheet.',
    icon: UserPen,
    hash: '#/kandidaten',
    target: '[data-tour="hr-status"]',
  },
  {
    id: 'hr-kontakt',
    block: 'kandidaten',
    role: 'hr',
    open: 'person',
    title: 'Kontakt nur auf Klick',
    text: 'E-Mail und Telefon stehen nie in Listen oder Suche. Erst „Kontakt anzeigen“ blendet sie ein, mit Kopieren-Knopf.',
    icon: Eye,
    hash: '#/kandidaten',
    target: '[data-tour="hr-kontakt"]',
  },

  // Abschluss
  {
    id: 'quellen',
    block: 'ende',
    title: 'Quellen und Hilfe',
    text: 'Alle Sheets, Formulare und Dokumente mit Direktlinks, dazu die ausführliche Erklärung der App.',
    icon: BookOpen,
    hash: '#/hilfe',
    target: '[data-tour="nav-hilfe"]',
  },
  {
    id: 'einstellungen',
    block: 'ende',
    title: 'Einstellungen',
    text: 'Hier stellst du Hell oder Dunkel und ein optionales Theme ein, schaltest das Mood-Meter an oder aus und startest diese Tour erneut.',
    icon: Settings,
    hash: '#/einstellungen',
    target: '[data-tour="nav-einstellungen"]',
  },
  {
    id: 'feedback',
    block: 'ende',
    title: 'Feedback geben',
    text: 'Etwas hakt oder fehlt? Hier schreibst du es in einer Minute auf. Es landet in einem eigenen Feedback-Sheet, das Lennert liest.',
    icon: MessageSquareText,
    hash: '#/einstellungen',
    target: '[data-tour="feedback"]',
  },
];
