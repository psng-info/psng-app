import {
  BookOpen,
  ListChecks,
  Mic,
  SquareCheckBig,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import type { View } from '@/app/router';

export interface IntroStep {
  title: string;
  text: string;
  icon: LucideIcon;
  /** Seite, auf der es weitergeht. */
  go?: { view: View; label: string };
}

/** Die fünf Schritte von „Kurz erklärt“. */
export const INTRO_STEPS: IntroStep[] = [
  {
    title: 'Deine To-dos',
    text: 'Unter To-dos siehst du mit „Meine“ alles, wofür du Owner bist. „Alle“ zeigt das ganze Team.',
    icon: ListChecks,
    go: { view: 'todos', label: 'To-dos öffnen' },
  },
  {
    title: 'Owner',
    text: 'Jedes To-do hat eine verantwortliche Person (Spalte Owner im Sheet). Ohne Owner landet es vorerst bei der Koordination.',
    icon: UserRound,
  },
  {
    title: 'Abhaken und Notizen',
    text: 'To-do öffnen, abhaken oder Notiz schreiben. Die App schreibt direkt ins Google Sheet.',
    icon: SquareCheckBig,
  },
  {
    title: 'Talks',
    text: 'Jeder Talk hat einen Ablauf in Schritten mit Owner und Fälligkeit. Der Talk-Bericht lässt sich direkt in der App ausfüllen.',
    icon: Mic,
    go: { view: 'talks', label: 'Talks öffnen' },
  },
  {
    title: 'Quellen und Einstellungen',
    text: 'Alle Sheets, Formulare und Doku stehen unter Quellen und Hilfe. Design und Mood-Meter stellst du unter Einstellungen ein.',
    icon: BookOpen,
    go: { view: 'hilfe', label: 'Quellen und Hilfe öffnen' },
  },
];
