import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/ui/shadcn/sheet';

const SHORTCUTS: { keys: string; what: string }[] = [
  { keys: 'j / k oder ↓ / ↑', what: 'nächstes oder voriges To-do' },
  { keys: 'Enter', what: 'To-do öffnen' },
  { keys: 'x', what: 'abhaken' },
  { keys: 'z oder Strg/Cmd+Z', what: 'letzte Änderung rückgängig' },
  { keys: 'n', what: 'neues To-do' },
  { keys: '/', what: 'suchen' },
  { keys: 'Esc', what: 'Detail schließen' },
  { keys: '?', what: 'diese Übersicht' },
];

/** Kleine Übersicht der Tastenkürzel. */
export function ShortcutsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        side="bottom"
        className="glass mx-auto w-full max-w-md lg:inset-x-auto lg:top-1/2 lg:bottom-auto lg:left-[calc(50%+116px)] lg:-translate-x-1/2 lg:-translate-y-1/2 lg:rounded-lg lg:border lg:pb-4"
      >
        <SheetHeader className="pr-10">
          <SheetTitle>Tastenkürzel</SheetTitle>
          <SheetDescription>Gelten am Computer, nicht in Eingabefeldern.</SheetDescription>
        </SheetHeader>
        <dl className="divide-line divide-y">
          {SHORTCUTS.map((s) => (
            <div key={s.keys} className="grid grid-cols-[9rem_1fr] gap-3 py-2 text-[15px]">
              <dt>
                <kbd className="bg-surface-2 border-line-strong rounded-md border px-2 py-0.5 font-mono text-[13px]">
                  {s.keys}
                </kbd>
              </dt>
              <dd className="text-muted">{s.what}</dd>
            </div>
          ))}
        </dl>
      </SheetContent>
    </Sheet>
  );
}
