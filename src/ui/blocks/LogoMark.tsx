import { cn } from '@/ui/lib/utils';

export type Org = 'psng' | 'bpsa';

/**
 * Logo von PSNG (Original, `public/psng-logo.png`) oder BPSA (`public/bpsa-logo.png`) auf einer runden weißen Fläche. Die Fläche sorgt
 * dafür, dass der rosa Glow im Dunkelmodus nicht als dunkler Kreis wirkt. Dekorativ, wenn kein Label gesetzt ist.
 */
export function LogoMark({
  org = 'psng',
  size = 28,
  label,
  className,
}: {
  org?: Org;
  size?: number;
  /** Zugänglicher Name. Ohne Label ist das Logo dekorativ. */
  label?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-block shrink-0 overflow-hidden rounded-full bg-[var(--logo-plate)]',
        className,
      )}
      style={{ width: `${size / 16}rem`, height: `${size / 16}rem` }}
    >
      <img
        src={`/${org}-logo.png`}
        alt={label ?? ''}
        width={size}
        height={size}
        draggable={false}
        className="size-full object-cover"
      />
    </span>
  );
}
