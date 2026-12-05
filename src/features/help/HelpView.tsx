import { ChevronRight, ExternalLink, Sparkles } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  DOCS,
  FORMS,
  SHEETS,
  formEditUrl,
  formFillUrl,
  sheetUrl,
  type DocSource,
  type FormSource,
  type SheetSource,
  type SourceRole,
} from '@/app/sources';
import { useHasRole } from '@/features/access/CurrentUser';
import { cn } from '@/ui/lib/utils';
import { Button } from '@/ui/shadcn/button';
import { useIntro } from './useIntro';

/** Link in einen neuen Tab. Der Hinweis „(neuer Tab)“ ist für Screenreader. */
function Ext({
  href,
  children,
  icon = false,
  className,
}: {
  href: string;
  children: ReactNode;
  icon?: boolean;
  className?: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'text-accent inline-flex min-h-11 items-center pointer-fine:min-h-9 gap-1.5 rounded-lg px-2 underline-offset-4 hover:underline focus-visible:underline',
        className,
      )}
    >
      <span>
        {children} <span className="sr-only">(neuer Tab)</span>
      </span>
      {icon && <ExternalLink className="size-3.5 shrink-0 opacity-60" aria-hidden="true" />}
    </a>
  );
}

/** Ausklappbare Gruppe. `<details>` bringt Tastatur und Zustand mit. */
function Group({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  return (
    <details open className="group border-line border-t last:border-b">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-lg px-1 [&::-webkit-details-marker]:hidden">
        <ChevronRight
          className="text-muted size-4 transition-transform group-open:rotate-90"
          aria-hidden="true"
        />
        <h3 className="font-display text-[17px] leading-6 font-semibold">{title}</h3>
        <span className="text-muted font-mono text-[13px]">{count}</span>
      </summary>
      <ul className="flex flex-col pb-4 pl-6">{children}</ul>
    </details>
  );
}

function SheetItem({ sheet }: { sheet: SheetSource }) {
  return (
    <li className="border-line border-t py-2 first:border-t-0">
      <Ext href={sheetUrl(sheet.id)} icon className="font-medium">
        {sheet.title}
      </Ext>
      <p className="text-muted px-2 text-[13px] leading-[18px]">{sheet.note}</p>
      <ul aria-label={`Tabs in ${sheet.title}`} className="mt-1 flex flex-wrap gap-x-1">
        {sheet.tabs.map((tab) => (
          <li key={tab.gid}>
            <Ext href={sheetUrl(sheet.id, tab.gid)} icon>
              {tab.name}
            </Ext>
          </li>
        ))}
      </ul>
    </li>
  );
}

function FormItem({ form }: { form: FormSource }) {
  return (
    <li className="border-line flex flex-wrap items-center justify-between gap-x-4 border-t py-2 first:border-t-0">
      <div className="min-w-0 px-2">
        <p className="font-medium">{form.title}</p>
        {form.answers && <p className="text-muted text-[13px] leading-[18px]">{form.answers}</p>}
      </div>
      <div className="flex flex-wrap">
        <Ext href={formFillUrl(form.id)} icon>
          Ausfüllen
        </Ext>
        <Ext href={formEditUrl(form.id)} icon>
          Bearbeiten
        </Ext>
      </div>
    </li>
  );
}

function DocItem({ doc }: { doc: DocSource }) {
  return (
    <li className="border-line border-t py-2 first:border-t-0">
      <Ext href={doc.href} icon className="font-medium">
        {doc.title}
      </Ext>
      <p className="text-muted px-2 text-[13px] leading-[18px]">{doc.note}</p>
    </li>
  );
}

/** `#/hilfe`: Verzeichnis aller Sheets, Formulare und Doku. HR und BPSA nur mit Rolle. */
export function HelpView() {
  const isHr = useHasRole('hr');
  const isBpsa = useHasRole('bpsa');
  const { openIntro } = useIntro();
  const allowed = (role: SourceRole | undefined) =>
    role === undefined || (role === 'hr' ? isHr : isBpsa);

  const sheets = SHEETS.filter((s) => allowed(s.role));
  const docs = DOCS.filter((d) => allowed(d.role));

  return (
    <section aria-labelledby="hilfe-title" className="flex max-w-3xl flex-col gap-6">
      <div>
        <h2 id="hilfe-title" className="font-display text-2xl leading-[30px] font-semibold">
          Quellen und Hilfe
        </h2>
        <p className="text-muted mt-1">Alle Sheets, Formulare und Dokumente an einem Ort.</p>
      </div>

      <div className="bg-surface border-line flex flex-wrap items-center justify-between gap-3 rounded-[10px] border py-2 pr-2 pl-4">
        <p className="flex items-center gap-2">
          <Sparkles className="text-accent size-4 shrink-0" aria-hidden="true" />
          Neu hier? Die App in zwei Minuten erklärt.
        </p>
        <Button type="button" variant="outline" size="sm" onClick={openIntro}>
          Erklärung öffnen
        </Button>
      </div>

      <div>
        <Group title="Sheets" count={sheets.length}>
          {sheets.map((s) => (
            <SheetItem key={s.id} sheet={s} />
          ))}
        </Group>
        <Group title="Formulare" count={FORMS.length}>
          {FORMS.map((f) => (
            <FormItem key={f.id} form={f} />
          ))}
        </Group>
        <Group title="Doku" count={docs.length}>
          {docs.map((d) => (
            <DocItem key={d.href} doc={d} />
          ))}
        </Group>
      </div>
    </section>
  );
}
