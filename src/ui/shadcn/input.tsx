import * as React from 'react';

import { cn } from '@/ui/lib/utils';

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      className={cn(
        'border-line-strong bg-card text-foreground placeholder:text-muted-foreground focus-visible:border-accent-brand min-h-11 w-full min-w-0 rounded-lg border px-3 py-2 text-base disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
}

export { Input };
