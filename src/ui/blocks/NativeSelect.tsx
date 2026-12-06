import { ChevronDown } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '@/ui/lib/utils';

/**
 * Natives Select mit eigener Optik. WebKit ignoriert `min-height` bei `appearance: auto` und
 * rendert 25 px. Mit `appearance-none` und eigenem Chevron bleibt die Tippfläche mindestens 44 px
 * hoch, das Auswahlmenü des Systems bleibt erhalten.
 * `className` geht an das Select, `wrapperClassName` an die Hülle.
 */
export function NativeSelect({
  className,
  wrapperClassName,
  children,
  ...props
}: ComponentProps<'select'> & { wrapperClassName?: string | undefined }) {
  return (
    <div className={cn('relative flex min-w-0 items-center', wrapperClassName)}>
      <select {...props} className={cn('block min-h-11 w-full appearance-none pr-10', className)}>
        {children}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="text-muted pointer-events-none absolute right-3 size-4"
      />
    </div>
  );
}
