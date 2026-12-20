import type { Place } from '@/types'

export type LatLng = [number, number]

function formatLatLng([lat, lng]: LatLng): string {
  return `${lat},${lng}`
}

/** Evenly spaced interior points to steer Google along the same corridor as the planned route. */
export function samplePolylineWaypoints(polyline: LatLng[], maxWaypoints: number): LatLng[] {
  if (polyline.length <= 2 || maxWaypoints <= 0) return []

  const last = polyline.length - 1
  const result: LatLng[] = []
  let prev: LatLng | null = null

  for (let i = 1; i <= maxWaypoints; i++) {
    const idx = Math.round((i * last) / (maxWaypoints + 1))
    if (idx <= 0 || idx >= last) continue

    const pt = polyline[idx]
    if (prev && prev[0] === pt[0] && prev[1] === pt[1]) continue
    result.push(pt)
    prev = pt
  }

  return result
}

export function buildGoogleMapsDirectionsUrl(options: {
  origin: Place
  destination: Place
  polyline: LatLng[]
  maxWaypoints?: number
}): string {
  const { origin, destination, polyline, maxWaypoints = 8 } = options

  const params = new URLSearchParams({
    api: '1',
    travelmode: 'driving',
    origin: formatLatLng([origin.lat, origin.lng]),
    destination: formatLatLng([destination.lat, destination.lng]),
  })

  const waypoints = samplePolylineWaypoints(polyline, maxWaypoints)
  if (waypoints.length > 0) {
    params.set('waypoints', waypoints.map((pt) => `${formatLatLng(pt)}`).join('|'))
  }

  return `https://www.google.com/maps/dir/?${params.toString()}`
}