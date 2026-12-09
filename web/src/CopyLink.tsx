import { LinkIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { COPY_LINK } from './copy'


/** Copies the link to the current view (viewLink.ts) for a colleague. The link holds only the
 * place and the layers, never the account, so it works for anyone who can sign in. */
export function CopyLink() {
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
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Copy link to this view" onClick={copy}>
          <LinkIcon aria-hidden="true" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>Copy link for a colleague</TooltipContent>
    </Tooltip>
  )
}
