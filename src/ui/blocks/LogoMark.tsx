import { cn } from '@/ui/lib/utils';

/**
 * Logo-Zeichen. Die Datei ist schwarz mit Alpha und wird per mask-image in der Markenfarbe
 * eingefärbt, damit es in hell und dunkel stimmt. Dekorativ, wenn kein Label gesetzt ist.
 */
export function LogoMark({
  size = 28,
  label,
  className,
}: {
  size?: number;
  /** Zugänglicher Name. Ohne Label ist das Zeichen dekorativ. */
  label?: string;
  className?: string;
}) {
  return (
    <span
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
      className={cn('bg-accent-brand inline-block shrink-0', className)}
      style={{
        width: size,
        height: size,
        WebkitMask: 'url(/psng-mark.png) center / contain no-repeat',
        mask: 'url(/psng-mark.png) center / contain no-repeat',
      }}
    />
  );
}
