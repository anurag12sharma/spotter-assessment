import type { RouteOption } from '../types'

function bearingDeg(
  lat0: number,
  lng0: number,
  lat1: number,
  lng1: number,
): number {
  const φ1 = (lat0 * Math.PI) / 180
  const φ2 = (lat1 * Math.PI) / 180
  const Δλ = ((lng1 - lng0) * Math.PI) / 180
  const y = Math.sin(Δλ) * Math.cos(φ2)
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ)
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360
}

/** Constant-speed position along simplified polyline. `elapsedHours` may be fractional. */
export function positionAlongRoute(
  route: RouteOption,
  elapsedHours: number,
): { lat: number; lng: number; heading: number } | null {
  const poly = route.polyline
  if (poly.length < 2 || route.duration_seconds <= 0) return null
  const frac = Math.min(1, Math.max(0, (elapsedHours * 3600) / route.duration_seconds))
  const segFloat = frac * (poly.length - 1)
  const i = Math.min(poly.length - 2, Math.floor(segFloat))
  const t = segFloat - i
  const [lat0, lng0] = poly[i]
  const [lat1, lng1] = poly[i + 1]
  let j = i
  while (j < poly.length - 2) {
    const dlat = poly[j + 1][0] - poly[j][0]
    const dlng = poly[j + 1][1] - poly[j][1]
    if (dlat * dlat + dlng * dlng > 1e-12) break
    j += 1
  }
  const heading = bearingDeg(poly[j][0], poly[j][1], poly[j + 1][0], poly[j + 1][1])
  return {
    lat: lat0 + t * (lat1 - lat0),
    lng: lng0 + t * (lng1 - lng0),
    heading,
  }
}

/** `hourOffset` may be fractional for smooth scrubbing / playback. */
export function simTimeMs(departureIso: string, hourOffset: number): number {
  return new Date(departureIso).getTime() + hourOffset * 3600_000
}

export function checkpointVisual(simMs: number, cpEtaMs: number) {
  const ahead = cpEtaMs - simMs
  if (ahead > 45 * 60_000) {
    return { opacity: 0.42, scale: 1, pulse: true }
  }
  if (ahead > 0) {
    const t = 1 - ahead / (45 * 60_000)
    return { opacity: 0.55 + t * 0.4, scale: 1 + t * 0.28, pulse: true }
  }
  const past = Math.min(1, -ahead / (90 * 60_000))
  return { opacity: 1 - past * 0.25, scale: 1.12 - past * 0.12, pulse: false }
}