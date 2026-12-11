import { useId } from 'react'
import {
  COVERAGE_COLOR,
  COVERAGE_DASH,
  FILL_OPACITY,
  GRID_FILL_OPACITY,
  NOT_OBSERVED_OPACITY,
  HATCH_OPACITY,
  OUTLINE_WIDTH,
} from '@/legendStyle'

// The map draws dashes in line widths. The swatches use the same line width, so the same pattern.
const svgDash = (dash: number[] | null) =>
  dash ? dash.map((length) => length * OUTLINE_WIDTH).join(' ') : undefined

/** A filled area with the layer's outline, as the map draws its zones. `faint` matches how
 * the map draws not_observed zones: a light fill and no outline. `grid` matches grid cells: a
 * stronger fill and no outline. */
export function AreaSwatch({
  color,
  dash,
  faint = false,
  grid = false,
  hatch = false,
}: {
  color: string
  dash: number[] | null
  faint?: boolean
  grid?: boolean
  /** A modelled hazard zone: diagonal hatch and an outline, as the map draws it. */
  hatch?: boolean
}) {
  const outlined = !faint && !grid
  // One id per swatch: the sidebar legend and the printed report both draw it, and a pattern
  // inside a display:none subtree is not painted, so a shared id leaves the report's swatch empty.
  const patternId = `swatch-hatch-${useId().replace(/:/g, '')}`
  return (
    <svg className="swatch shrink-0" width="28" height="16" aria-hidden="true">
      {hatch && (
        <defs>
          <pattern id={patternId} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="6" stroke={color} strokeWidth="2" />
          </pattern>
        </defs>
      )}
      <rect
        x="1"
        y="1"
        width="26"
        height="14"
        fill={hatch ? `url(#${patternId})` : color}
        fillOpacity={hatch ? HATCH_OPACITY : faint ? NOT_OBSERVED_OPACITY : grid ? GRID_FILL_OPACITY : FILL_OPACITY}
        stroke={outlined ? color : 'none'}
        strokeWidth={OUTLINE_WIDTH}
        strokeDasharray={outlined ? svgDash(dash) : undefined}
      />
    </svg>
  )
}

/** The dash-dot coverage boundary. */
export function BoundarySwatch() {
  return (
    <svg className="swatch shrink-0" width="28" height="16" aria-hidden="true">
      <line
        x1="1"
        y1="8"
        x2="27"
        y2="8"
        stroke={COVERAGE_COLOR}
        strokeWidth={OUTLINE_WIDTH}
        strokeDasharray={svgDash(COVERAGE_DASH)}
      />
    </svg>
  )
}
