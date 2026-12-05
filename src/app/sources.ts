/** Verzeichnis aller Sheets, Formulare und Dokumente für `#/hilfe`. Nur öffentliche IDs, keine Daten. */

/** Rollen, die eine Quelle sehen dürfen. Ohne Angabe sehen alle sie. */
export type SourceRole = 'hr' | 'bpsa';

export interface SheetTab {
  name: string;
  gid: number;
}

export interface SheetSource {
  id: string;
  title: string;
  note: string;
  tabs: SheetTab[];
  /** Nur mit dieser Rolle anzeigen. */
  role?: SourceRole;
}

export interface FormSource {
  id: string;
  title: string;
  /** Wohin die Antworten laufen, wenn bekannt. */
  answers?: string;
}

export interface DocSource {
  title: string;
  note: string;
  href: string;
  role?: SourceRole;
}

export const sheetUrl = (id: string, gid?: number): string =>
  `https://docs.google.com/spreadsheets/d/${id}/edit${gid === undefined ? '' : `#gid=${gid}`}`;
export const formFillUrl = (id: string): string => `https://docs.google.com/forms/d/${id}/viewform`;
export const formEditUrl = (id: string): string => `https://docs.google.com/forms/d/${id}/edit`;
const docUrl = (id: string): string => `https://docs.google.com/document/d/${id}/edit`;
const GITHUB = 'https://github.com/psng-info/psng-app';

export const SHEETS: SheetSource[] = [
  {
    id: '1RconQa9454jAwtibcp2kcoZAnAh2dK1ZhHHMBG1oCJM',
    title: 'Koordination To-dos',
    note: 'Alle To-dos des Teams.',
    tabs: [
      { name: 'To-dos', gid: 0 },
      { name: 'Anleitung', gid: 1 },
    ],
  },
  {
    id: '12bBZKGjUA_ilIqYgz5racmCWZL_M7uBIjLLYsDlwfeI',
    title: 'PSNG Lectures & Speaker',
    note: 'Talks, Speaker, Ablauf-Schritte, Berichte und die Zugangsliste.',
    tabs: [
      { name: 'Lectures', gid: 0 },
      { name: 'Speaker', gid: 1 },
      { name: 'Info', gid: 2 },
      { name: 'Talk-Schritte', gid: 1285991587 },
      { name: 'Talk-Berichte', gid: 1395520428 },
      { name: 'Speaker-Formular', gid: 2009910162 },
      { name: 'Zugang', gid: 1572268432 },
    ],
  },
  {
    id: '10PYamzuwl_9-cnoJOkbl0SO1sWvPrRWuhy8u0SaVS7Y',
    title: 'HR-Sheet',
    note: 'Kandidat:innen und Mitglieder. Nur für die Rolle HR.',
    role: 'hr',
    tabs: [
      { name: 'Formularantworten 1', gid: 981660572 },
      { name: 'Eingang', gid: 777000111 },
      { name: 'Kandidaten', gid: 814660516 },
      { name: 'Abbrüche', gid: 424242 },
      { name: 'Notizen', gid: 555000111 },
      { name: 'Members', gid: 0 },
      { name: 'Alumni', gid: 7924981 },
    ],
  },
  {
    id: '1avCLBCcHPuVjUGJbWeNXFikxHw9cHQzM6aQhsij8ueE',
    title: 'BPSA To-dos',
    note: 'To-dos der BPSA. In der App nur lesen.',
    role: 'bpsa',
    tabs: [{ name: 'To-dos', gid: 0 }],
  },
];

export const FORMS: FormSource[] = [
  {
    id: '1e_2Yu8-nQDE9iNWwF7yhH0XJD5yT4W5nzef9h6p28Vs',
    title: 'PSNG Lecture: Speaker-Infos',
    answers: 'Antworten im Lecture-Sheet, Tab Speaker-Formular.',
  },
  {
    id: '1kovMXR4vz-ayYxyrSuEDEEPKP6VCz5bnJ3P7mvD-KgY',
    title: 'PSNG Lecture: Talk-Bericht (intern)',
    answers: 'Antworten im Lecture-Sheet, Tab Talk-Berichte.',
  },
  {
    id: '13qV0ic9EOuDpREMeaRgU4yf0SqvE-8y_XeVRe97BGm0',
    title: 'PSNG: Mitmachen im Orga-Team',
    answers: 'Antworten im HR-Sheet, Tab Formularantworten 1.',
  },
  {
    id: '1e4RZKbjPik9CnnwIgBB0PLWasgy2i0rtlnmR7WYqvQA',
    title: 'Tag der offenen Tür',
    answers: 'Antworten nur im Formular selbst, keine Tabelle verknüpft.',
  },
  {
    id: '16WU-tEfp7rfTDistngluPWsafo4MSkiPDKifor8LGv8',
    title: 'PSNG x BPSA #1 Feedback',
    answers: 'Antworten in der Tabelle „PSNG x BPSA #1 Feedback Formular (Antworten)“.',
  },
];

export const DOCS: DocSource[] = [
  {
    title: 'PSNG-Wiki',
    note: 'Wie wir arbeiten, Grundlagen und Absprachen.',
    href: docUrl('1Xf2zs-pLAnBLS7rYe3h3vIsKElqrpxPmu9m_Rz8VlfM'),
  },
  {
    title: 'PSNG-Meetings',
    note: 'Protokolle der Treffen.',
    href: docUrl('1PtB8kgYMVedHRCqQYWB_X_75_tGux3c8Z7h5JcsAp6o'),
  },
  {
    title: 'PSNG für neue Mitglieder',
    note: 'Einstieg ins Team.',
    href: docUrl('1JhpwyQegUkzwJ7Ek91OzKfeSjX2ky7dBqHW6X0qUCok'),
  },
  {
    title: 'SOP HR: Kandidatenprozess',
    note: 'Lesefassung. Nur für die Rolle HR.',
    href: docUrl('178tjqRYJF2ElRRcpL3rQ1R7c2cNFOvagC-yP1Uq6-eA'),
    role: 'hr',
  },
  {
    title: 'App: README',
    note: 'Einrichtung der App auf GitHub.',
    href: `${GITHUB}#readme`,
  },
  {
    title: 'App: Runbook',
    note: 'Betrieb und Pflege der App auf GitHub.',
    href: `${GITHUB}/blob/main/docs/runbook.md`,
  },
  {
    title: 'App: Spezifikation',
    note: 'Was die App kann und warum, auf GitHub.',
    href: `${GITHUB}/blob/main/docs/spec.md`,
  },
];
