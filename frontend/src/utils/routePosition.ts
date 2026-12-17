import type { RouteOption } from '../types'

/** Constant-speed position along simplified polyline for timeline scrubbing. */
export function positionAlongRoute(
  route: RouteOption,
  elapsedHours: number,
): { lat: number; lng: number } | null {
  const poly = route.polyline
  if (poly.length < 2 || route.duration_seconds <= 0) return null
  const frac = Math.min(1, Math.max(0, (elapsedHours * 3600) / route.duration_seconds))
  const segFloat = frac * (poly.length - 1)
  const i = Math.min(poly.length - 2, Math.floor(segFloat))
  const t = segFloat - i
  const [lat0, lng0] = poly[i]
  const [lat1, lng1] = poly[i + 1]
  return { lat: lat0 + t * (lat1 - lat0), lng: lng0 + t * (lng1 - lng0) }
}

export function simTimeMs(departureIso: string, hourOffset: number): number {
  return new Date(departureIso).getTime() + hourOffset * 3600_000
}