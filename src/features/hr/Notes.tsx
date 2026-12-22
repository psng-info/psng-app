import { useState, type FormEvent } from 'react';
import { OFFLINE_HINT, useOnline } from '@/data/online';
import { SheetsError } from '@/data/sheets/SheetsAdapter';
import type { Person } from '@/domain/hr';
import { QueueButton, QueuedNote } from '@/features/ai/QueueNote';
import { TextArea } from '@/ui/blocks';
import { Button } from '@/ui/shadcn/button';

/** So viele Notizen zeigt der Abschnitt, bis man „Alle n Notizen zeigen“ wählt. */
export const NOTES_SHOWN = 3;

interface Props {
  person: Person;
  /** Schreibt die Notiz (Name der Person und „Von“ setzt der Aufrufer). Wirft bei Fehler. */
  onAdd: (person: Person, text: string) => Promise<unknown>;
}

/** Fehlertext ohne Zellinhalte. SheetsError-Texte sind für Menschen gedacht. */
const errorText = (err: unknown): string =>
  `Speichern fehlgeschlagen. ${
    err instanceof SheetsError ? err.message : 'Bitte neu laden und nochmal versuchen.'
  }`;

/** Notizen einer Person (neueste zuerst) und ein Feld für eine neue Notiz. Der Kommentar aus Kandidaten steht immer ganz darunter, dort endet er oft mit dem neuesten Stand. */
export function Notes({ person: p, onAdd }: Props) {
  const online = useOnline();
  const [all, setAll] = useState(false);
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const comment = p.k['Kommentar'];
  const shown = all ? p.notes : p.notes.slice(0, NOTES_SHOWN);

  const submit = (e: FormEvent): void => {
    e.preventDefault();
    if (!text.trim() || saving || !online) return;
    setSaving(true);
    setError('');
    onAdd(p, text).then(
      () => {
        setText('');
        setSaving(false);
      },
      (err: unknown) => {
        setError(errorText(err));
        setSaving(false);
      },
    );
  };

  return (
    <section aria-labelledby={`notes-${p.key}`} className="flex flex-col gap-2">
      <h4 id={`notes-${p.key}`} className="font-display text-[15px] font-semibold">
        Notizen
      </h4>
      {p.notes.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {shown.map((n, i) => (
            <li key={`${n['Datum']}-${i}`} className="bg-surface-2 rounded-lg p-3">
              <p className="text-muted text-xs">
                {[n['Datum'], n['Von']].filter(Boolean).join(' · ') || 'Notiz'}
              </p>
              <p className="mt-1 text-sm break-words whitespace-pre-wrap">{n['Notiz']}</p>
            </li>
          ))}
        </ul>
      ) : (
        !comment && <p className="text-muted text-sm">Noch keine Notizen.</p>
      )}
      {p.notes.length > NOTES_SHOWN && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="self-start"
          aria-expanded={all}
          onClick={() => setAll((v) => !v)}
        >
          {all ? 'Weniger zeigen' : `Alle ${p.notes.length} Notizen zeigen`}
        </Button>
      )}
      {comment && (
        <div className="bg-surface-2 rounded-lg p-3">
          <p className="text-muted text-xs">Kommentar</p>
          <p className="mt-1 text-sm break-words whitespace-pre-wrap">{comment}</p>
        </div>
      )}
      <form onSubmit={submit} className="mt-1 flex flex-col gap-2">
        <TextArea
          label="Neue Notiz"
          value={text}
          rows={3}
          onChange={setText}
          error={error || undefined}
          hint={online ? undefined : OFFLINE_HINT}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="submit"
            variant="outline"
            className="min-h-11"
            disabled={!online || saving || !text.trim()}
            title={online ? undefined : OFFLINE_HINT}
          >
            {saving ? 'Speichert …' : 'Notiz speichern'}
          </Button>
          <QueueButton kind="people" id={p.key} text={text} onQueued={() => setText('')} />
        </div>
        <QueuedNote kind="people" id={p.key} />
      </form>
    </section>
  );
}
