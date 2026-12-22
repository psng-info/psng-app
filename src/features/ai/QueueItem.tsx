import { useEffect, useId, useRef, useState } from 'react';
import { controlClass } from '@/ui/blocks/fields';
import { cn } from '@/ui/lib/utils';
import { Button } from '@/ui/shadcn/button';

/** Ein vorgemerkter Text mit „Bearbeiten“ und „Entfernen“. Bearbeiten ersetzt den Text. */
export function QueueItem({
  label,
  hint,
  text,
  max,
  onSave,
  onRemove,
}: {
  label: string;
  /** Kleine Zeile über dem Namen, z. B. „To-do“. */
  hint?: string;
  text: string;
  /** Höchstzahl der Zeichen, die an Claude gehen. */
  max: number;
  onSave: (text: string) => void;
  onRemove: () => void;
}) {
  /** Text beim Öffnen und Entwurf, null = nur lesen. */
  const [edit, setEdit] = useState<{ from: string; draft: string } | null>(null);
  const fieldId = useId();
  const editButton = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const editing = edit !== null;
  const wasEditing = useRef(false);

  // Fokus ins Feld (ans Ende) und danach zurück auf den Knopf, sonst verliert die Tastatur die Stelle.
  useEffect(() => {
    if (editing) {
      field.current?.focus();
      field.current?.setSelectionRange(field.current.value.length, field.current.value.length);
    } else if (wasEditing.current) editButton.current?.focus();
    wasEditing.current = editing;
  }, [editing]);

  const draft = edit?.draft.trim() ?? '';
  const tooLong = draft.length > max;

  const save = (): void => {
    if (!edit || !draft || tooLong) return;
    // Kam während des Bearbeitens eine Zeile dazu, bleibt sie erhalten.
    const added = text.startsWith(`${edit.from}\n`) ? text.slice(edit.from.length) : '';
    onSave(draft + added);
    setEdit(null);
  };

  return (
    <div className="border-line flex flex-col gap-2 rounded-md border p-3">
      <div className="text-sm">
        {hint && <p className="text-muted">{hint}</p>}
        <p className={cn('break-words', hint ? 'font-bold' : 'text-muted font-medium')}>{label}</p>
      </div>
      {edit ? (
        <>
          <label htmlFor={fieldId} className="sr-only">
            Vorgemerkter Text: {label}
          </label>
          <textarea
            id={fieldId}
            rows={4}
            ref={field}
            value={edit.draft}
            onChange={(e) => setEdit({ ...edit, draft: e.target.value })}
            className={cn(controlClass, 'resize-y')}
          />
          {tooLong && (
            <p role="alert" className="text-crit text-sm">
              Zu lang: höchstens {max.toLocaleString('de-DE')} Zeichen.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={!draft || tooLong} onClick={save}>
              Speichern
            </Button>
            <Button type="button" variant="outline" onClick={() => setEdit(null)}>
              Abbrechen
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm break-words whitespace-pre-wrap">{text}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              ref={editButton}
              type="button"
              variant="outline"
              onClick={() => setEdit({ from: text, draft: text })}
            >
              Bearbeiten
            </Button>
            <Button type="button" variant="ghost" onClick={onRemove}>
              Entfernen
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
