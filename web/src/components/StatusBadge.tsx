import { CircleCheckIcon, CircleDashedIcon, CircleIcon, CircleSlashIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { STATUS_LABEL } from '@/evidence'
import type { CoverageStatus } from '@/types'

/** Each state has its own label, icon and border, so none is told apart by colour (PRD 10.5). */
const STYLE = {
  observed: { variant: 'observed', Icon: CircleCheckIcon },
  not_observed: { variant: 'outline', Icon: CircleIcon },
  no_coverage: { variant: 'outline', Icon: CircleSlashIcon },
  not_assessed: { variant: 'dashed', Icon: CircleDashedIcon },
} as const

export function StatusBadge({ status }: { status: CoverageStatus }) {
  const { variant, Icon } = STYLE[status]
  return (
    <Badge variant={variant}>
      <Icon aria-hidden="true" />
      {STATUS_LABEL[status]}
    </Badge>
  )
}
