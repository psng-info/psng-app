import { Undo2 } from 'lucide-react';
import { cn } from '@/ui/lib/utils';
import { useUndo } from './UndoContext';

/**
 * Knopf „Rückgängig“ im App-Rahmen: nimmt die jüngste Änderung zurück. Ausgegraut, wenn nichts da ist.
 * `bar`: Zeile mit Text in der Seitenleiste, `icon`: nur Symbol in der mobilen Kopfzeile.
 */
export function UndoButton({
  variant,
  className,
}: {
  variant: 'bar' | 'icon';
  className?: string;
}) {
  const { canUndo, last, undoLast } = useUndo();
  const name = last ? `Rückgängig: ${last.label}` : 'Rückgängig';
  return (
    <button
      type="button"
      onClick={() => void undoLast()}
      disabled={!canUndo}
      aria-label={name}
      title={name}
      className={cn(
        'hover:bg-line/60 inline-flex min-h-11 items-center gap-3 rounded-lg disabled:opacity-50 disabled:hover:bg-transparent',
        variant === 'bar'
          ? 'text-muted hover:text-fg px-3 text-left text-[14px]'
          : 'min-w-11 justify-center',
        className,
      )}
    >
      <Undo2 className="size-5 shrink-0" aria-hidden="true" />
      {variant === 'bar' && <span>Rückgängig</span>}
    </button>
  );
}
