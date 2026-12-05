import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DOCS, FORMS, SHEETS, formEditUrl, formFillUrl, sheetUrl } from '@/app/sources';
import { makePerson, type Role } from '@/domain/people';
import { CurrentUserContext } from '@/features/access/CurrentUser';
import { HelpView } from './HelpView';
import { IntroContext } from './useIntro';

function setup(roles: Role[]) {
  const person = makePerson({ name: 'Demo', kuerzel: 'DM', emails: ['demo@example.org'], roles });
  render(
    <CurrentUserContext.Provider
      value={{ user: { ...person, email: 'demo@example.org' }, team: [person] }}
    >
      <IntroContext.Provider
        value={{
          noticeVisible: true,
          hideForever: () => undefined,
          hideForSession: () => undefined,
          openIntro: () => undefined,
        }}
      >
        <HelpView />
      </IntroContext.Provider>
    </CurrentUserContext.Provider>,
  );
}

describe('HelpView', () => {
  it('zeigt mit Rolle kern weder HR- noch BPSA-Quellen', () => {
    setup(['kern']);
    expect(screen.getByText('Koordination To-dos')).toBeInTheDocument();
    expect(screen.queryByText('HR-Sheet')).not.toBeInTheDocument();
    expect(screen.queryByText('BPSA To-dos')).not.toBeInTheDocument();
    expect(screen.queryByText('SOP HR: Kandidatenprozess')).not.toBeInTheDocument();
  });

  it('zeigt HR-Sheet und HR-SOP nur mit Rolle hr, BPSA-Sheet nur mit Rolle bpsa', () => {
    setup(['kern', 'hr']);
    expect(screen.getByText('HR-Sheet')).toBeInTheDocument();
    expect(screen.getByText('SOP HR: Kandidatenprozess')).toBeInTheDocument();
    expect(screen.queryByText('BPSA To-dos')).not.toBeInTheDocument();
  });

  it('zeigt BPSA mit Rolle bpsa', () => {
    setup(['kern', 'bpsa']);
    expect(screen.getByText('BPSA To-dos')).toBeInTheDocument();
    expect(screen.queryByText('HR-Sheet')).not.toBeInTheDocument();
  });

  it('öffnet Links in neuem Tab, mit Hinweis für Screenreader und Direktlink auf den Tab', () => {
    setup(['kern']);
    const lectures = SHEETS.find((s) => s.title === 'PSNG Lectures & Speaker');
    const tab = lectures?.tabs.find((t) => t.name === 'Talk-Berichte');
    const list = screen.getByRole('list', { name: 'Tabs in PSNG Lectures & Speaker' });
    const link = within(list).getByRole('link', { name: 'Talk-Berichte (neuer Tab)' });
    expect(link).toHaveAttribute('href', sheetUrl(lectures?.id ?? '', tab?.gid));
    expect(link.getAttribute('href')).toContain('#gid=1395520428');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('listet je Formular Ausfüllen und Bearbeiten', () => {
    setup(['kern']);
    const form = FORMS[0];
    expect(form).toBeDefined();
    const fill = screen.getAllByRole('link', { name: 'Ausfüllen (neuer Tab)' })[0];
    const edit = screen.getAllByRole('link', { name: 'Bearbeiten (neuer Tab)' })[0];
    expect(fill).toHaveAttribute('href', formFillUrl(form?.id ?? ''));
    expect(edit).toHaveAttribute('href', formEditUrl(form?.id ?? ''));
    expect(screen.getAllByRole('link', { name: 'Ausfüllen (neuer Tab)' })).toHaveLength(
      FORMS.length,
    );
  });
});

describe('Quellenliste', () => {
  it('hat eindeutige IDs und gültige Tab-Kennungen', () => {
    const ids = [...SHEETS.map((s) => s.id), ...FORMS.map((f) => f.id)];
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of SHEETS) for (const t of s.tabs) expect(Number.isInteger(t.gid)).toBe(true);
    for (const d of DOCS) expect(d.href.startsWith('https://')).toBe(true);
  });
});
