/** Verzeichnis aller Sheets, Formulare und Dokumente für `#/hilfe`. Nur öffentliche IDs, keine Daten. */

/** Rollen, die eine Quelle sehen dürfen. Ohne Angabe sehen alle sie. */
export type SourceRole = 'hr' | 'bpsa' | 'koordination';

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
const folderUrl = (id: string): string => `https://drive.google.com/drive/folders/${id}`;
const fileUrl = (id: string): string => `https://drive.google.com/file/d/${id}/view`;
/** Meetings-Doc (ein Tab je Protokoll) und Wiki, auch als Quelle in der Timeline verlinkt. */
export const MEETINGS_URL = docUrl('1PtB8kgYMVedHRCqQYWB_X_75_tGux3c8Z7h5JcsAp6o');
export const WIKI_URL = docUrl('1Xf2zs-pLAnBLS7rYe3h3vIsKElqrpxPmu9m_Rz8VlfM');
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
    note: 'Talks, Speaker, Ablauf-Schritte und Berichte.',
    tabs: [
      { name: 'Lectures', gid: 0 },
      { name: 'Speaker', gid: 1 },
      { name: 'Info', gid: 2 },
      { name: 'Talk-Schritte', gid: 1285991587 },
      { name: 'Talk-Berichte', gid: 1395520428 },
      { name: 'Speaker-Formular', gid: 2009910162 },
    ],
  },
  {
    id: '1pinRvu613TWJ-8xaB-s5KUSWXOUCpE_MaVl5tsXOLpk',
    title: 'PSNG Orga-App Zugang',
    note: 'Zugangsliste und Rollen für die App (Leserechte genügen).',
    tabs: [{ name: 'Zugang', gid: 0 }],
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
  {
    id: '1BmuxrFZItPQ5MasRNDnp8SJDu2_eK48DywoBXCOMv6w',
    title: 'PSNG Timeline',
    note: 'Rückblick und Planung, nur Koordination.',
    role: 'koordination',
    tabs: [{ name: 'Timeline', gid: 2126266463 }],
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

// --- PSNG intern ------------------------------------------------------------

/** Ein Link im Bereich „PSNG intern“. Zweck-Zeile kurz und neutral. */
export interface InternLink {
  title: string;
  note: string;
  href: string;
  /** Nur mit dieser Rolle anzeigen. */
  role?: SourceRole;
}

export interface InternGroup {
  title: string;
  links: InternLink[];
  /** Hinweis unter der Liste. */
  hint?: string;
}

export const INTERN_INTRO =
  'Wie das PSNG intern aufgebaut ist und wo was liegt. Die zentrale Quelle bleibt das Wiki.';

export const INTERN: InternGroup[] = [
  {
    title: 'Wissen und Beschlüsse',
    links: [
      {
        title: 'PSNG-Wiki',
        note: 'Ziele, Rollen, SOPs und Beschlüsse. Die zentrale Quelle.',
        href: WIKI_URL,
      },
      {
        title: 'PSNG-Meetings',
        note: 'Protokolle und Agenda der Treffen.',
        href: MEETINGS_URL,
      },
      {
        title: 'PSNG für neue Mitglieder',
        note: 'Einstieg ins Team.',
        href: docUrl('1JhpwyQegUkzwJ7Ek91OzKfeSjX2ky7dBqHW6X0qUCok'),
      },
      {
        title: 'Satzung',
        note: 'Satzung des Vereins.',
        href: fileUrl('1hb-wRDpC7EApD1vYZ7CXmERdkgsNk9bs'),
      },
      {
        title: 'Student Forum 2027',
        note: 'Planung zum Student Forum 2027.',
        href: docUrl('1DI_EHDYDh1Sg6dWd5iVDkDNkerZhDwD7eUHZlIIl-bs'),
      },
    ],
  },
  {
    title: 'Ablagen im Drive',
    links: [
      {
        title: 'PSNG',
        note: 'Hauptordner.',
        href: folderUrl('1zZ7yU38oh7fSJCnl2w_raPJP6jf69Z61'),
      },
      {
        title: 'HR',
        note: 'Ablage für HR. Nur für die Rolle HR.',
        href: folderUrl('1plp_1ZUZbn2diryBI-oQ4BGADbP0UrCF'),
        role: 'hr',
      },
      {
        title: 'Lecture Series',
        note: 'Ablage der Lecture Series.',
        href: folderUrl('1qLw_sg7iF22S8EZmD0eSeZqwxH8PcLsq'),
      },
      {
        title: 'Events',
        note: 'Ablage für Veranstaltungen.',
        href: folderUrl('1iAGvXgG9H0NEQHaxzOKD7Xqgen46oskR'),
      },
      {
        title: 'Outreach & Kooperationen',
        note: 'Ablage für Outreach und Kooperationen.',
        href: folderUrl('1MxJCmFckHY-bAn5j3JpvTjYhLSwDHmeX'),
      },
      {
        title: 'uniMIND Outreach 2026',
        note: 'Ablage zum Outreach mit uniMIND 2026.',
        href: folderUrl('1Jf0xZTFCraEDN4jaLmWclG-4dEGBsCWk'),
      },
      {
        title: 'Marketing',
        note: 'Ablage für Marketing.',
        href: folderUrl('1OM_4RnILCnbPo00pfQOqgJN06Tu_Q4sw'),
      },
      {
        title: 'Website',
        note: 'Ablage für die Website.',
        href: folderUrl('171m2qNhcRFomJS6D3pXzECfpK7vfUQQX'),
      },
      {
        title: 'IT',
        note: 'Ablage für IT, unter anderem KI-Vorlagen.',
        href: folderUrl('1od77SoSFYNO-Oew2qiIhJT7l06idG7NZ'),
      },
      {
        title: 'Vereinsgründung',
        note: 'Unterlagen zur Vereinsgründung, darunter die Satzung.',
        href: folderUrl('1l5VAH_HupLLYT8ekB5mzQTnsJ4ikL_JM'),
      },
      {
        title: 'Akademische Ressourcen',
        note: 'Sammlung akademischer Ressourcen.',
        href: folderUrl('1fqtIVfOJg-QDZQJ0ik4j5DqVBWGiOQ3T'),
      },
      {
        title: 'Fotos+Videos',
        note: 'Fotos und Videos.',
        href: folderUrl('1Th9-ziu9vnZEIzgBS0mqgeOzDaotvkmd'),
      },
    ],
  },
  {
    title: 'Prozesse (SOPs)',
    hint: 'Weitere SOPs stehen im Wiki unter SOPs.',
    links: [
      {
        title: 'SOP HR: Kandidatenprozess',
        note: 'Lesefassung. Nur für die Rolle HR.',
        href: docUrl('178tjqRYJF2ElRRcpL3rQ1R7c2cNFOvagC-yP1Uq6-eA'),
        role: 'hr',
      },
    ],
  },
];
