import { cn } from '@/ui/lib/utils';

/**
 * PSNG-Logo (Original, `public/psng-logo.png`) auf einer runden weißen Fläche. Die Fläche sorgt
 * dafür, dass der rosa Glow im Dunkelmodus nicht als dunkler Kreis wirkt. Dekorativ, wenn kein Label gesetzt ist.
 */
export function LogoMark({
  size = 28,
  label,
  className,
}: {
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
      style={{ width: size, height: size }}
    >
      <img
        src="/psng-logo.png"
        alt={label ?? ''}
        width={size}
        height={size}
        draggable={false}
        className="size-full object-cover"
      />
    </span>
  );
}
