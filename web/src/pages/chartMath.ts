/** The arithmetic behind the section pages' charts (#146), kept apart so it can be tested alone. */

/** 1, 2, 2.5 or 5 times a power of ten, at or above the value: a clean top for an axis. */
export function niceCeiling(value: number): number {
  if (value <= 0) return 0
  const power = 10 ** Math.floor(Math.log10(value))
  for (const factor of [1, 2, 2.5, 5, 10]) if (factor * power >= value) return factor * power
  return 10 * power
}

/** An axis tick: whole numbers with thousands separators, else up to 2 decimals. */
export const formatTick = (value: number) =>
  Number.isInteger(value) ? value.toLocaleString('en-US') : value.toLocaleString('en-US', { maximumFractionDigits: 2 })

/** "46 %" style share, to the nearest percent, or one decimal under 1 %. */
export function formatShare(share: number): string {
  const percent = share * 100
  return `${percent < 1 && percent > 0 ? percent.toFixed(1) : Math.round(percent)}%`
}

/** White or near-black text, whichever reads on the fill. */
export function inkOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const linear = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  const luminance = 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
  return luminance > 0.36 ? '#0f172a' : '#ffffff'
}
