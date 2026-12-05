import { speakerPhoto } from '@/domain/photos';
import type { Talk } from '@/domain/talks/types';
import { Avatar } from '@/ui/blocks';
import { cn } from '@/ui/lib/utils';

/** Ein Avatar pro Speaker:in, bei mehreren leicht überlappend. Dekorativ, die Namen stehen daneben. */
export function SpeakerAvatars({
  talk,
  size,
  className,
}: {
  talk: Talk;
  size: number;
  className?: string;
}) {
  const names = talk.speakers.map((x) => x.name).filter(Boolean);
  if (names.length === 0) return null;
  return (
    <span aria-hidden="true" className={cn('inline-flex shrink-0 items-center', className)}>
      {names.map((n, i) => (
        <Avatar
          key={n}
          name={n}
          src={speakerPhoto(n)}
          size={size}
          className={cn(i > 0 && '-ml-2 ring-2 ring-[var(--surface)]')}
        />
      ))}
    </span>
  );
}
