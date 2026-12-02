import type { ReactNode } from 'react'
import { ExternalLinkIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

/** The id of the hidden text that says a link opens in a new tab. App renders it once. */
export const NEW_TAB_NOTE_ID = 'new-tab-note'

/** A source link. Its accessible name stays the source name, and the new-tab note is a description. */
export function ExternalLink({
  href,
  children,
  className,
}: {
  href: string
  children: ReactNode
  className?: string
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-describedby={NEW_TAB_NOTE_ID}
      className={cn('inline items-baseline', className)}
    >
      {children}
      <ExternalLinkIcon aria-hidden="true" className="ml-1 inline size-3 align-[-1px]" />
    </a>
  )
}
