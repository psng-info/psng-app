import { LoaderCircle } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { OFFLINE_HINT, useOnline } from '@/data/online';
import { useCreateFeedback } from '@/data/repos/feedback';
import { SheetsError } from '@/data/sheets/SheetsAdapter';
import {
  EMPTY_FEEDBACK,
  RATINGS,
  validateFeedback,
  viewLabel,
  type FeedbackErrors,
  type FeedbackInput,
} from '@/domain/feedback';
import { TextArea, TextField } from '@/ui/blocks';
import { useIsDesktop } from '@/ui/lib/useMediaQuery';
import { cn } from '@/ui/lib/utils';
import { Button } from '@/ui/shadcn/button';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/ui/shadcn/sheet';
import { useCurrentUser } from '../access/CurrentUser';

/** Fehlertext ohne Zellinhalte. SheetsError-Texte sind für Menschen gedacht. */
const errorText = (err: unknown): string =>
  `Speichern fehlgeschlagen. ${
    err instanceof SheetsError ? err.message : 'Bitte neu laden und nochmal versuchen.'
  }`;

/** Feedback-Formular: rechtes Panel am Desktop, Bottom-Sheet mobil. */
export function FeedbackSheet({
  open,
  onClose,
  onSent,
}: {
  open: boolean;
  onClose: () => void;
  onSent: () => void;
}) {
  const desktop = useIsDesktop();
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        side={desktop ? 'right' : 'bottom'}
        className={cn(
          desktop ? 'w-full max-w-md overflow-y-auto' : 'glass mx-auto w-full max-w-xl',
        )}
      >
        {open && <FeedbackForm onClose={onClose} onSent={onSent} />}
      </SheetContent>
    </Sheet>
  );
}

function FeedbackForm({ onClose, onSent }: { onClose: () => void; onSent: () => void }) {
  const user = useCurrentUser();
  const online = useOnline();
  const [input, setInput] = useState<FeedbackInput>({ ...EMPTY_FEEDBACK, name: user.name });
  const [errors, setErrors] = useState<FeedbackErrors>({});
  const [formError, setFormError] = useState('');
  const ratingName = useId();
  const save = useCreateFeedback({
    onSuccess: () => {
      onSent();
      onClose();
    },
    onError: (e) => setFormError(errorText(e)),
  });

  const set =
    (k: keyof FeedbackInput) =>
    (v: string): void =>
      setInput((i) => ({ ...i, [k]: v }));

  const submit = (e: FormEvent): void => {
    e.preventDefault();
    setFormError('');
    const found = validateFeedback(input);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    save.mutate({ input, email: user.email, view: viewLabel(window.location.hash) });
  };

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4" aria-label="Feedback">
      <SheetHeader className="pr-10">
        <SheetTitle>Feedback geben</SheetTitle>
        <SheetDescription>
          Was hilft dir, was stört oder fehlt? Es landet im eigenen Feedback-Sheet (Ordner IT), mit
          deinem Namen und deiner E-Mail.
        </SheetDescription>
      </SheetHeader>

      <TextField
        label="Name"
        value={input.name}
        onChange={set('name')}
        error={errors.name}
        autoComplete="name"
      />

      <fieldset className="m-0 flex min-w-0 flex-col gap-1 border-0 p-0">
        <legend className="text-muted mb-1 text-sm font-medium">
          Bewertung der App (1 schwierig, 5 sehr gut, freiwillig)
        </legend>
        <div className="grid grid-cols-5 gap-1">
          {RATINGS.map((r) => (
            <label
              key={r.value}
              className={cn(
                'relative flex min-h-14 cursor-pointer flex-col items-center justify-center rounded-lg border px-1 text-center',
                'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--accent-brand)]',
                input.rating === r.value
                  ? 'border-accent bg-accent-soft text-accent font-bold'
                  : 'border-line-strong hover:bg-surface-2',
              )}
            >
              <input
                type="radio"
                name={ratingName}
                value={r.value}
                checked={input.rating === r.value}
                onChange={() => set('rating')(r.value)}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
              <span className="font-mono text-base">{r.value}</span>
              <span className="text-[12px] leading-4">{r.label}</span>
            </label>
          ))}
        </div>
        {errors.rating && <p className="text-crit text-sm">{errors.rating}</p>}
      </fieldset>

      <TextArea label="Was hilft dir?" value={input.helps} onChange={set('helps')} rows={3} />
      <TextArea
        label="Was stört oder fehlt?"
        value={input.lacks}
        onChange={set('lacks')}
        rows={3}
      />
      <TextArea label="Idee" value={input.idea} onChange={set('idea')} rows={3} />

      {errors.form && (
        <p role="alert" className="text-crit text-sm">
          {errors.form}
        </p>
      )}
      {formError && (
        <p role="alert" className="text-crit text-sm">
          {formError}
        </p>
      )}
      {!online && <p className="text-muted text-sm">{OFFLINE_HINT}</p>}

      <SheetFooter>
        <Button type="submit" disabled={save.isPending || !online}>
          {save.isPending && (
            <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />
          )}
          Absenden
        </Button>
        <SheetClose asChild>
          <Button type="button" variant="outline">
            Abbrechen
          </Button>
        </SheetClose>
      </SheetFooter>
    </form>
  );
}
