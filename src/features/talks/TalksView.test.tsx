import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { UndoProvider } from '@/app/undo';
import { AuthProvider } from '@/auth/AuthProvider';
import { AdapterProvider } from '@/data/AdapterContext';
import { DemoAdapter } from '@/data/sheets/DemoAdapter';
import { AccessGate } from '@/features/access/AccessGate';
import { TalksView } from './TalksView';

const TODAY = new Date(2026, 10, 26);

function setup(param?: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <AdapterProvider>
          <AccessGate>
            <UndoProvider>
              <TalksView today={TODAY} {...(param ? { param } : {})} />
            </UndoProvider>
          </AccessGate>
        </AdapterProvider>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe('TalksView (Demo-Daten)', () => {
  it('zeigt den nächsten Talk, filtert über die Zahlenzeile und öffnet das Detail', async () => {
    setup();

    const next = await screen.findByRole('region', { name: 'Nächster Talk' });
    expect(within(next).getByText(/in 4 Tagen/)).toBeInTheDocument();
    expect(within(next).getByText(/Zwei Perspektiven/)).toBeInTheDocument();

    const list = screen.getByRole('region', { name: 'Talkliste' });
    expect(within(list).getByText('12 Talks')).toBeInTheDocument();

    const filter = screen.getByRole('button', { name: /anstehend/ });
    fireEvent.click(filter);
    expect(filter).toHaveAttribute('aria-pressed', 'true');
    expect(within(list).getByText('4 von 12 Talks')).toBeInTheDocument();
  });

  it('Route mit Schlüssel öffnet das Detail mit Ablauf, Kontakt nur auf Klick', async () => {
    setup('03.12.2026 · Selina Marquardt');
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByText(/^Ablauf/)).toBeVisible();
    expect(within(sheet).getByRole('button', { name: /Kontakt anzeigen/ })).toBeInTheDocument();
    expect(within(sheet).queryByText(/@/)).not.toBeInTheDocument();
  });

  it('Detail: Als Nächstes mit drei Schritten, jeder weitere Schritt bleibt abhakbar und änderbar', async () => {
    setup('03.12.2026 · Selina Marquardt');
    const sheet = await screen.findByRole('dialog');
    const next = await within(sheet).findByRole('region', { name: 'Als Nächstes' });
    expect(within(next).getAllByRole('checkbox')).toHaveLength(3);
    // Zugeklappt, aber da: jeder zutreffende Schritt genau einmal, jeweils mit Owner und Notiz.
    const heading = within(sheet).getByText(/^Ablauf · \d+ von \d+/).textContent ?? '';
    const [, done, total] = /(\d+) von (\d+)/.exec(heading) ?? [];
    const edit = { name: /bearbeiten, Owner/, hidden: true };
    expect(within(sheet).getAllByRole('button', edit)).toHaveLength(Number(total));
    const boxes = { name: /^Als erledigt markieren:/, hidden: true };
    expect(within(sheet).getAllByRole('checkbox', boxes)).toHaveLength(
      Number(total) - Number(done),
    );
    expect(within(sheet).getByText('Bericht ausfüllen')).toBeVisible();
  });

  it('Zahlen: Tabelle mit Spaltenüberschriften und Fußnote', async () => {
    setup();
    const table = await screen.findByRole('table', {
      name: 'Teilnehmende und YouTube-Views je Talk',
    });
    const heads = within(table)
      .getAllByRole('columnheader')
      .map((h) => h.textContent);
    expect(heads).toContain('Teilnehmende');
    expect(heads.join(' ')).toContain('Views nach 4 Wochen');
    expect(screen.getByText(/fehlt: der Wert sollte schon da sein/)).toBeInTheDocument();
  });

  it('schreibt: Owner eines Schritts ändern und einen Schritt abhaken', async () => {
    const append = vi.spyOn(DemoAdapter.prototype, 'append');
    setup('03.12.2026 · Selina Marquardt');
    await screen.findByRole('dialog');

    const edit = await screen.findByRole('button', {
      name: /^Raum bzw\. Zoom organisiert bearbeiten/,
    });
    fireEvent.click(edit);
    const sheet = await screen.findByRole('dialog');
    const save = within(sheet).getByRole('button', { name: 'Speichern' });
    expect(save).toBeDisabled();
    fireEvent.change(within(sheet).getByLabelText('Owner'), { target: { value: 'Lokale Orga' } });
    fireEvent.click(save);

    await waitFor(() => expect(append).toHaveBeenCalledTimes(1));
    const row = append.mock.calls[0]?.[2] as string[];
    expect(row.slice(2)).toEqual(['Raum/Zoom', '', 'Lokale Orga', 'Demo', '']);
    expect(
      await screen.findByRole('button', {
        name: 'Raum bzw. Zoom organisiert bearbeiten, Owner: Lokale Orga',
      }),
    ).toBeInTheDocument();

    const box = screen
      .getAllByRole('checkbox', { name: /^Als erledigt markieren:/ })
      .find((b) => !/Raum/.test(b.getAttribute('aria-label') ?? ''));
    if (!box) throw new Error('kein offener Schritt');
    fireEvent.click(box);
    await waitFor(() => expect(append).toHaveBeenCalledTimes(2));
    expect((append.mock.calls[1]?.[2] as string[])[3]).toBe('erledigt');
  });
});
