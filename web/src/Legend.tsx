import { COVERAGE_LEGEND } from './copy'
import {
  COVERAGE_COLOR,
  COVERAGE_DASH,
  OUTLINE_WIDTH,
  legendItems,
  outlineDashes,
} from './legendStyle'
import type { Layer } from './types'

interface Props {
  layers: Layer[]
  visible: Record<string, boolean>
  /** Layers the map has drawn at least one unclassified zone of (isUnclassified). */
  unclassified?: Record<string, boolean>
}

// The map draws dashes in line widths. The swatches use the same line width, so the same pattern.
const svgDash = (dash: number[] | null) =>
  dash ? dash.map((length) => length * OUTLINE_WIDTH).join(' ') : undefined

function AreaSwatch({ color, dash }: { color: string; dash: number[] | null }) {
  return (
    <svg className="swatch" width="28" height="16" aria-hidden="true">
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

function BoundarySwatch() {
  return (
    <svg className="swatch" width="28" height="16" aria-hidden="true">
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

/** Names every colour and line on the map, for the layers that are switched on (FR-04).
 * Each entry has a text label and each layer its own outline, so nothing relies on colour alone. */
export function Legend({ layers, visible, unclassified = {} }: Props) {
  if (layers.length === 0) return null
  const dashes = outlineDashes(layers)
  const shown = layers.filter((layer) => visible[layer.id])
  return (
    <details className="legend" open>
      <summary>Legend</summary>
      {shown.length === 0 ? (
        <p>Switch on a layer to see its legend.</p>
      ) : (
        <ul className="legend-list">
          {shown.map((layer) => (
            <li key={layer.id}>
              <span className="legend-layer">{layer.title}</span>
              <ul className="legend-list">
                {legendItems(layer, unclassified[layer.id]).map((item) => (
                  <li key={item.label} className="legend-item">
                    <AreaSwatch color={item.color} dash={dashes[layer.id]} />
                    <span>{item.label}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
          <li className="legend-item">
            <BoundarySwatch />
            <span>{COVERAGE_LEGEND}</span>
          </li>
        </ul>
      )}
    </details>
  )
}
