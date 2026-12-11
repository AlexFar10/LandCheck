import { CircleCheckIcon, CircleDashedIcon, CircleIcon, CircleSlashIcon, WavesIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { isModelledZone, statusHelp, statusLabel } from '@/evidence'
import type { CoverageStatus } from '@/types'

/** Each state has its own label, icon and border, so none is told apart by colour (PRD 10.5). */
const STYLE = {
  observed: { variant: 'observed', Icon: CircleCheckIcon },
  not_observed: { variant: 'outline', Icon: CircleIcon },
  no_coverage: { variant: 'outline', Icon: CircleSlashIcon },
  not_assessed: { variant: 'dashed', Icon: CircleDashedIcon },
} as const

/** A modelled zone (#161) keeps its state's border but has its own words, and its in-zone state its
 * own icon, so it is never read as an observation. */
const MODELLED_ICON = { observed: WavesIcon, not_observed: CircleIcon } as const

/** A coverage state. On hover it says what the state means. With `count`, it is a tally of
 * layers in that state, such as "Observed 2". With `hazardType`, the words follow the layer's
 * hazard type (`statusLabel`). */
export function StatusBadge({
  status,
  hazardType,
  count,
}: {
  status: CoverageStatus
  hazardType?: string
  count?: number
}) {
  const { variant, Icon: plain } = STYLE[status]
  const modelled = isModelledZone(hazardType) ? MODELLED_ICON[status as 'observed' | 'not_observed'] : undefined
  const Icon = modelled ?? plain
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant={variant}>
          <Icon aria-hidden="true" />
          {statusLabel(status, hazardType)}
          {count !== undefined && <span className="font-mono tabular-nums">{count}</span>}
        </Badge>
      </TooltipTrigger>
      <TooltipContent>{statusHelp(status, hazardType)}</TooltipContent>
    </Tooltip>
  )
}
