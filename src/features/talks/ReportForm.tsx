import { Check, LoaderCircle } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { OFFLINE_HINT, useOnline } from '@/data/online';
import { useCreateReport } from '@/data/repos/talks';
import { SheetsError } from '@/data/sheets/SheetsAdapter';
import { col } from '@/domain/rows';
import {
  EMPTY_REPORT,
  validateReport,
  YES_NO,
  type ReportErrors,
  type ReportInput,
} from '@/domain/talks/report';
import type { Talk } from '@/domain/talks/types';
import { SelectField, TextArea, TextField } from '@/ui/blocks';
import { Button } from '@/ui/shadcn/button';
import { useCurrentUser } from '../access/CurrentUser';
import { useTalkUndo } from './useTalkUndo';

const YES_NO_OPTIONS = [
  { value: '', label: 'Keine Angabe' },
  ...YES_NO.map((v) => ({ value: v, label: v })),
];

/** Fehlertext ohne Zellinhalte. SheetsError-Texte sind für Menschen gedacht. */
const errorText = (err: unknown): string =>
  `Speichern fehlgeschlagen. ${
    err instanceof SheetsError ? err.message : 'Bitte neu laden und nochmal versuchen.'
  }`;

/** Vorhandene Berichte als Hinweis: nur Name und Datum, nie Inhalte oder Kontaktdaten. */
function ExistingReports({ talk }: { talk: Talk }) {
  if (talk.reports.length === 0) return null;
  return (
    <ul className="text-sm">
      {talk.reports.map((r) => {
        const by = col(r, 'Ausgefüllt von');
        const day = col(r, 'Zeitstempel').slice(0, 10);
        return (
          <li key={r._row} className="text-ok flex items-center gap-1.5">
            <Check aria-hidden="true" className="size-4 shrink-0" />
            <span>
              Bericht vorhanden{by ? `: von ${by}` : ''}
              {day ? ` am ${day}` : ''}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Talk-Bericht direkt ausfüllen (statt Google-Formular). Schreibt eine neue Zeile in Talk-Berichte. */
export function ReportForm({ talk }: { talk: Talk }) {
  const user = useCurrentUser();
  const online = useOnline();
  const [input, setInput] = useState<ReportInput>(EMPTY_REPORT);
  const [errors, setErrors] = useState<ReportErrors>({});
  const [formError, setFormError] = useState('');
  const [saved, setSaved] = useState(false);
  const talkUndo = useTalkUndo();
  const save = useCreateReport({
    onSuccess: (written, v) => {
      talkUndo.reportSaved(v.talk, written);
      setInput(EMPTY_REPORT);
      setSaved(true);
    },
    onError: (e) => setFormError(errorText(e)),
  });

  const set =
    (k: keyof ReportInput) =>
    (v: string): void => {
      setInput((i) => ({ ...i, [k]: v }));
      setSaved(false);
    };

  const submit = (e: FormEvent): void => {
    e.preventDefault();
    setFormError('');
    setSaved(false);
    const found = validateReport(input);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    if ((Object.values(input) as string[]).every((v) => !v.trim())) {
      setFormError('Bitte mindestens ein Feld ausfüllen.');
      return;
    }
    save.mutate({ talk: talk.key, input, by: user.name });
  };

  return (
    <div className="flex flex-col gap-3">
      <ExistingReports talk={talk} />
      <details className="border-line bg-bg rounded-lg border">
        <summary className="flex min-h-11 cursor-pointer items-center px-3 text-sm font-medium">
          Bericht ausfüllen
        </summary>
        <form
          noValidate
          onSubmit={submit}
          className="border-line flex flex-col gap-4 border-t p-3"
          aria-label="Talk-Bericht"
        >
          <p className="text-muted text-sm">
            Wird als neue Zeile in Talk-Berichte gespeichert, unter deinem Namen ({user.name}).
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField
              label="Teilnehmende vor Ort"
              value={input.onsite}
              onChange={set('onsite')}
              error={errors.onsite}
              inputMode="numeric"
              autoComplete="off"
            />
            <TextField
              label="Teilnehmende online (Maximum)"
              value={input.online}
              onChange={set('online')}
              error={errors.online}
              inputMode="numeric"
              autoComplete="off"
            />
          </div>
          <TextArea label="Was lief gut?" value={input.good} onChange={set('good')} rows={3} />
          <TextArea
            label="Was lief schlecht, was verbessern?"
            value={input.bad}
            onChange={set('bad')}
            rows={3}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField
              label="Aufnahme vorhanden?"
              value={input.recording}
              onChange={set('recording')}
              options={YES_NO_OPTIONS}
              error={errors.recording}
            />
            <SelectField
              label="Endorsement und Empfehlungen in der Dankesmail erfragt?"
              value={input.endorsement}
              onChange={set('endorsement')}
              options={YES_NO_OPTIONS}
              error={errors.endorsement}
            />
          </div>
          <TextArea
            label="Speaker-Empfehlungen"
            value={input.recommendations}
            onChange={set('recommendations')}
            rows={3}
            hint={'Eine Person pro Zeile, z. B. "Name (Institution)".'}
          />
          <TextArea
            label="Neue Interessierte fürs Mitmachen"
            value={input.interested}
            onChange={set('interested')}
            rows={3}
            hint="Name und Kontakt. Kontaktdaten nur hier, nicht in Listen."
          />
          <TextArea label="Sonstige Notizen" value={input.notes} onChange={set('notes')} rows={3} />
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="submit"
              disabled={save.isPending || !online}
              title={!online ? OFFLINE_HINT : undefined}
            >
              {save.isPending && (
                <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />
              )}
              Speichern
            </Button>
            {!online && <span className="text-muted text-sm">{OFFLINE_HINT}</span>}
          </div>
          <p
            role="status"
            className={saved ? 'text-ok flex items-center gap-1.5 text-sm font-medium' : 'sr-only'}
          >
            {saved && (
              <>
                <Check aria-hidden="true" className="size-4" />
                Bericht gespeichert.
              </>
            )}
          </p>
          {formError && (
            <p role="alert" className="text-crit text-sm">
              {formError}
            </p>
          )}
        </form>
      </details>
    </div>
  );
}
