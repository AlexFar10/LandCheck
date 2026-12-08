/** Ease in and out: a slow start, speed in the middle and a soft landing, like a camera on a
 * dolly. Used for the map's flights to a searched address or a shared place. */
export function easeInOutCubic(t: number): number {
  const x = Math.min(1, Math.max(0, t))
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2
}

/** The flight to a place. MapLibre sets its length from the distance and the speed, and jumps
 * straight there for people who ask for reduced motion (`essential` stays false). */
export const FLIGHT = {
  speed: 0.8,
  curve: 1.6,
  maxDuration: 4000,
  easing: easeInOutCubic,
} as const
