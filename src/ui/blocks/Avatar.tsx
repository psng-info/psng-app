import { useState } from 'react';
import { teamPhoto } from '@/domain/photos';
import { cn } from '@/ui/lib/utils';
import { initialsOf } from './initials';

/**
 * Rundes Foto, sonst Initialen (kein Foto oder Ladefehler). Dekorativ: der Name steht daneben.
 * Teammitglieder rosé, Rollen und Gruppen neutral.
 */
export function Avatar({
  name,
  src,
  size = 20,
  member = false,
  className,
}: {
  name: string;
  /** Foto-Pfad, z. B. aus `teamPhoto(name)`. */
  src?: string;
  /** Durchmesser in Pixeln. */
  size?: number;
  member?: boolean;
  className?: string;
}) {
  const [failed, setFailed] = useState<string | undefined>();
  const showImg = !!src && failed !== src;
  return (
    <span
      aria-hidden="true"
      style={{
        width: `${size / 16}rem`,
        height: `${size / 16}rem`,
        fontSize: `${Math.max(10, Math.round(size * 0.4)) / 16}rem`,
      }}
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full leading-none font-bold',
        member || src ? 'bg-accent-soft text-accent' : 'bg-line text-muted',
        className,
      )}
    >
      {showImg ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          onError={() => setFailed(src)}
          className="size-full object-cover"
        />
      ) : (
        initialsOf(name)
      )}
    </span>
  );
}

/** Person mit Foto (Team) oder Initialen und Name, nur zur Anzeige. */
export function OwnerChip({ name, member = false }: { name: string; member?: boolean }) {
  if (!name) return null;
  return (
    <span className="border-line bg-surface inline-flex min-h-6 items-center gap-1.5 rounded-full border py-0.5 pr-2.5 pl-0.5 text-xs whitespace-nowrap">
      <Avatar name={name} member={member} src={member ? teamPhoto(name) : undefined} />
      {name}
    </span>
  );
}
