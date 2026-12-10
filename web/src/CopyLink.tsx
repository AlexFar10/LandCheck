import { LinkIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { COPY_LINK } from './copy'

/** Copies the link to the current view (viewLink.ts) for a colleague. The link holds only the
 * place and the layers, never the account, so it works for anyone who can sign in. It sits at
 * the bottom of the evidence panel, next to Export PDF (#145). Its name starts with the visible
 * label, so voice control finds it by what it says. */
export function CopyLink({ className }: { className?: string }) {
  const copy = () => {
    // Called inside the click, which browsers require for the clipboard.
    const write = navigator.clipboard?.writeText(window.location.href)
    if (!write) {
      toast.error(COPY_LINK.failed, { description: COPY_LINK.failedDetail })
      return
    }
    write.then(
      () => toast.success(COPY_LINK.done, { description: COPY_LINK.doneDetail }),
      () => toast.error(COPY_LINK.failed, { description: COPY_LINK.failedDetail }),
    )
  }
  return (
    <Button variant="outline" aria-label="Copy link to this view" className={className} onClick={copy}>
      <LinkIcon aria-hidden="true" />
      Copy link
    </Button>
  )
}
