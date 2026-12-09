import * as React from 'react'
import { cn } from '@/lib/utils'

/** A key to press, such as "/" or "Esc". */
function Kbd({ className, ...props }: React.ComponentProps<'kbd'>) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        'pointer-events-none inline-flex h-5 min-w-5 items-center justify-center rounded border border-border bg-subtle px-1 font-mono text-[11px] font-medium text-muted-foreground select-none',
        className,
      )}
      {...props}
    />
  )
}

export { Kbd }
