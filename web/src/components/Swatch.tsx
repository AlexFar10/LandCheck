import { COVERAGE_COLOR, COVERAGE_DASH, OUTLINE_WIDTH } from '@/legendStyle'

// The map draws dashes in line widths. The swatches use the same line width, so the same pattern.
const svgDash = (dash: number[] | null) =>
  dash ? dash.map((length) => length * OUTLINE_WIDTH).join(' ') : undefined

/** A filled area with the layer's outline, as the map draws its zones. */
export function AreaSwatch({ color, dash }: { color: string; dash: number[] | null }) {
  return (
    <svg className="swatch shrink-0" width="28" height="16" aria-hidden="true">
      <rect
        x="1"
        y="1"
        width="26"
        height="14"
        fill={color}
        fillOpacity={0.35}
        stroke={color}
        strokeWidth={OUTLINE_WIDTH}
        strokeDasharray={svgDash(dash)}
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
