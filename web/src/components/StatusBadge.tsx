import { CircleCheckIcon, CircleDashedIcon, CircleIcon, CircleSlashIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { STATUS_HELP, STATUS_LABEL } from '@/evidence'
import type { CoverageStatus } from '@/types'

/** Each state has its own label, icon and border, so none is told apart by colour (PRD 10.5). */
const STYLE = {
  observed: { variant: 'observed', Icon: CircleCheckIcon },
  not_observed: { variant: 'outline', Icon: CircleIcon },
  no_coverage: { variant: 'outline', Icon: CircleSlashIcon },
  not_assessed: { variant: 'dashed', Icon: CircleDashedIcon },
} as const

/** A coverage state. On hover it says what the state means. With `count`, it is a tally of
 * layers in that state, such as "Observed 2". */
export function StatusBadge({ status, count }: { status: CoverageStatus; count?: number }) {
  const { variant, Icon } = STYLE[status]
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant={variant}>
          <Icon aria-hidden="true" />
          {STATUS_LABEL[status]}
          {count !== undefined && <span className="font-mono tabular-nums">{count}</span>}
        </Badge>
      </TooltipTrigger>
      <TooltipContent>{STATUS_HELP[status]}</TooltipContent>
    </Tooltip>
  )
}
