import { useId, type ReactNode } from 'react';
import { cn } from '@/ui/lib/utils';

/** Abschnitt mit Überschrift (h2, die Seite hat h1), optional Zähler, Hinweis und Aktion rechts. */
export function Section({
  title,
  count,
  hint,
  action,
  id,
  className,
  tour,
  children,
}: {
  title: string;
  count?: string | undefined;
  hint?: string | undefined;
  action?: ReactNode;
  id?: string;
  className?: string;
  /** Anker für die geführte Tour (`data-tour`). */
  tour?: string;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <section
      id={id}
      aria-labelledby={titleId}
      data-tour={tour}
      className={cn('scroll-mt-20', className)}
    >
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={titleId} className="font-display text-[17px] leading-6 font-semibold">
          {title}
          {count && (
            <span className="text-muted ml-2 font-mono text-[13px] font-normal">{count}</span>
          )}
        </h2>
        {action}
      </div>
      {hint && <p className="text-muted -mt-2 mb-3 text-[13px] leading-[18px]">{hint}</p>}
      {children}
    </section>
  );
}

/** Zwischenüberschrift innerhalb einer Karte oder Gruppe. */
export function SubHeading({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <h4
      className={cn(
        'font-display text-muted mb-2 text-[13px] leading-[18px] font-semibold',
        className,
      )}
    >
      {children}
    </h4>
  );
}
