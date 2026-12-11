import type { ReactNode } from 'react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Disclosure } from '@/components/Disclosure'
import { formatShare, formatTick, inkOn, niceCeiling } from './chartMath'

/** Small charts for the section pages (#146), drawn with plain elements. Every value is also in
 * the table under the chart and in each mark's tooltip, so nothing depends on colour or hover.
 * Marks follow the house specs: at most 24 px thick, a 4 px rounded data end, 2 px gaps. */

export interface Mark {
  key: string
  /** The category, in the text colour. */
  label: string
  value: number
  /** The value as printed, with its unit. */
  valueText: string
  /** More detail for the tooltip, such as a count or a method. */
  detail?: string
  /** The mark's own colour, when marks stand for different things (a bar per layer). */
  color?: string
  /** Shown under the label, such as the source tag. */
  tag?: ReactNode
}

/** One mark you can hover or focus to read its value. */
function MarkTip({ mark, children }: { mark: Mark; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent>
        <span className="font-semibold">{mark.valueText}</span> · {mark.label}
        {mark.detail && <span className="block text-[11.5px] opacity-80">{mark.detail}</span>}
      </TooltipContent>
    </Tooltip>
  )
}

/** Horizontal bars from one baseline, the value at each tip. For a magnitude per category. */
export function BarList({ marks, color, label }: { marks: Mark[]; color?: string; label: string }) {
  const max = Math.max(...marks.map((m) => m.value), 0)
  return (
    <ul aria-label={label} className="flex flex-col gap-2.5">
      {marks.map((mark) => (
        <li key={mark.key} className="grid grid-cols-[minmax(0,14rem)_minmax(0,1fr)] items-center gap-3 max-[700px]:grid-cols-1 max-[700px]:gap-1">
          <span className="flex flex-col items-start gap-1 text-[12.5px] leading-[17px] text-ink-2">
            {mark.label}
            {mark.tag}
          </span>
          <span className="flex min-w-0 items-center gap-2">
            <MarkTip mark={mark}>
              <span
                tabIndex={0}
                aria-label={`${mark.label}: ${mark.valueText}`}
                className="block h-3 shrink-0 rounded-r-[4px] outline-none hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring"
                style={{
                  width: max > 0 ? `calc((100% - 6rem) * ${mark.value / max})` : 0,
                  backgroundColor: mark.color ?? color,
                }}
              />
            </MarkTip>
            <span className="font-mono text-[12px] whitespace-nowrap text-foreground tabular-nums">{mark.valueText}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}

/** Columns from a zero baseline, one per category. For a count per band or a value per year.
 * A value below zero hangs under the baseline, so a negative value never reads as zero. */
export function Columns({
  marks,
  color,
  label,
  axis,
}: {
  marks: Mark[]
  color: string
  label: string
  /** The axis' name, such as "cells" or "median NDVI". */
  axis: string
}) {
  const top = niceCeiling(Math.max(...marks.map((m) => m.value), 0))
  const low = -niceCeiling(-Math.min(...marks.map((m) => m.value), 0))
  const span = top - low
  const at = (value: number) => (span > 0 ? ((value - low) / span) * 100 : 0)
  // Round ticks: the top, zero and the bottom, with a half-way tick when the axis starts at zero.
  const ticks = [...new Set(low < 0 ? [top, 0, low] : [top, top / 2, 0])]
  return (
    <figure aria-label={label} className="flex flex-col gap-1.5">
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-2">
        <div className="relative h-40 min-w-6 font-mono text-[11px] text-muted-foreground tabular-nums" aria-hidden="true">
          {ticks.map((tick) => (
            <span key={tick} className="absolute right-0 translate-y-1/2 leading-3" style={{ bottom: `${at(tick)}%` }}>
              {formatTick(tick)}
            </span>
          ))}
        </div>
        <div className="relative h-40">
          {/* Hairline gridlines at the ticks; the zero line is the baseline. */}
          {ticks.map((tick) => (
            <div
              key={tick}
              aria-hidden="true"
              className="absolute inset-x-0 border-t border-border"
              style={{ bottom: `${at(tick)}%` }}
            />
          ))}
          <div className="absolute inset-0 flex justify-around gap-0.5">
            {marks.map((mark) => (
              <div key={mark.key} className="relative flex w-full max-w-6 justify-center">
                <MarkTip mark={mark}>
                  <span
                    tabIndex={0}
                    aria-label={`${mark.label}: ${mark.valueText}`}
                    className={`absolute inset-x-0 block outline-none hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring ${mark.value < 0 ? 'rounded-b-[4px]' : 'rounded-t-[4px]'}`}
                    style={{
                      bottom: `${at(Math.min(mark.value, 0))}%`,
                      height: `${span > 0 ? (Math.abs(mark.value) / span) * 100 : 0}%`,
                      backgroundColor: color,
                    }}
                  />
                </MarkTip>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-2" aria-hidden="true">
        <span className="invisible min-w-6 font-mono text-[11px]">{formatTick(low < 0 ? low : top)}</span>
        <div className="flex justify-around gap-0.5 font-mono text-[10.5px] text-muted-foreground">
          {marks.map((mark) => (
            <span key={mark.key} className="w-full max-w-12 text-center whitespace-nowrap">
              {mark.label}
            </span>
          ))}
        </div>
      </div>
      <figcaption className="text-[11.5px] text-muted-foreground">{axis}</figcaption>
    </figure>
  )
}

export interface Part {
  key: string
  label: string
  share: number
  color: string
  detail?: string
}

/** One whole split into its parts, 28 px tall, each part's share printed inside when it fits. */
export function SegmentedBar({ parts, label }: { parts: Part[]; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex h-7 w-full gap-0.5">
      {parts
        .filter((part) => part.share > 0)
        .map((part) => {
          const text = formatShare(part.share)
          const mark: Mark = { key: part.key, label: part.label, value: part.share, valueText: text, detail: part.detail }
          return (
            <MarkTip key={part.key} mark={mark}>
              <span
                tabIndex={0}
                aria-label={`${part.label}: ${text}`}
                className="flex h-full min-w-0 items-center rounded-[4px] px-1.5 text-[11.5px] font-semibold outline-none hover:opacity-85 focus-visible:ring-2 focus-visible:ring-ring"
                style={{ flexGrow: part.share, flexBasis: 0, backgroundColor: part.color, color: inkOn(part.color) }}
              >
                {/* Only where it fits with room on both sides; otherwise the tooltip and table have it. */}
                {part.share >= 0.09 && <span aria-hidden="true">{text}</span>}
              </span>
            </MarkTip>
          )
        })}
    </div>
  )
}

/** The legend: a swatch beside each name, names in the text colour. */
export function Legend({ items }: { items: { key: string; label: string; color: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5" aria-label="Legend">
      {items.map((item) => (
        <li key={item.key} className="flex items-center gap-1.5 text-[12px] text-ink-2">
          <span aria-hidden="true" className="size-3 shrink-0 rounded-[3px]" style={{ backgroundColor: item.color }} />
          {item.label}
        </li>
      ))}
    </ul>
  )
}

/** The chart's values as a table, folded under it. */
export function TableView({ caption, head, rows }: { caption: string; head: string[]; rows: (string | number)[][] }) {
  return (
    <Disclosure label="Show as a table">
      <table className="mt-2 w-full border-collapse text-[12.5px]">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {head.map((cell, i) => (
              <th key={cell} scope="col" className={`border-b px-2 py-1 font-semibold text-ink-2 ${i === 0 ? 'text-left' : 'text-right'}`}>
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={String(row[0])}>
              {row.map((cell, i) => (
                <td key={i} className={`border-b border-border/60 px-2 py-1 ${i === 0 ? 'text-left' : 'text-right font-mono tabular-nums'}`}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Disclosure>
  )
}
