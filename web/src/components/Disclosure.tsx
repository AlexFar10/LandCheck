import { useState, type ReactNode } from 'react'
import { ChevronDownIcon } from 'lucide-react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { cn } from '@/lib/utils'

/** A labelled section that opens on click. Its content stays in the page while closed, so its
 * text can still be found. It slides open (index.css, "Motion"). */
export function Disclosure({
  label,
  defaultOpen = false,
  className,
  children,
}: {
  label: ReactNode
  defaultOpen?: boolean
  className?: string
  children: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <Collapsible open={open} onOpenChange={setOpen} className={cn('group/disclosure', className)}>
      <CollapsibleTrigger className="-ml-0.5 inline-flex h-[26px] items-center gap-1 rounded px-0.5 text-[12.5px] font-medium hover:bg-muted">
        <ChevronDownIcon
          aria-hidden="true"
          className="size-3.5 -rotate-90 transition-transform duration-200 group-data-[state=open]/disclosure:rotate-0 motion-reduce:transition-none"
        />
        {label}
      </CollapsibleTrigger>
      <CollapsibleContent forceMount hidden={!open} className="reveal pt-1.5">
        {children}
      </CollapsibleContent>
    </Collapsible>
  )
}
