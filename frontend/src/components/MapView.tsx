import { MapPin } from 'lucide-react'
import type { MapRef } from 'react-map-gl/maplibre'
import { useEffect, useMemo, useRef, useState } from 'react'
import Map, { Layer, Marker, NavigationControl, Popup, Source } from 'react-map-gl/maplibre'
import { getMapStyle } from '../mapStyle'
import type { Checkpoint, HeatmapData, Place, RouteOption } from '../types'
import { riskColors } from '../theme'
import { checkpointVisual, positionAlongRoute, simTimeMs } from '../utils/routePosition'
import type { DecidingStop } from '../utils/tripInsights'
import { useSpotterLiteMode } from '@/hooks/useSpotterLiteMode'
import { HeatmapControls, type HeatmapLayer } from './HeatmapControls'
import { MapEmptyHint } from './MapEmptyHint'
import { RiskLegend } from './RiskLegend'
import { TruckMarker } from './TruckMarker'
import 'maplibre-gl/dist/maplibre-gl.css'

interface Props {
  routes: RouteOption[]
  selectedId: string | null
  heatmap: HeatmapData | null
  bbox: [number, number, number, number] | null
  origin: Place | null
  destination: Place | null
  departureAt: string | null
  planning: boolean
  planToken: string | null
  decision: DecidingStop | null
}

function sameStop(a: { lat: number; lng: number; eta: string }, b: { lat: number; lng: number; eta: string }) {
  return a.lat === b.lat && a.lng === b.lng && a.eta === b.eta
}

function frameCorridor(
  map: {
    fitBounds: (
      bounds: [[number, number], [number, number]],
      options: { padding: ReturnType<typeof overlayPadding>; duration: number; maxZoom: number },
    ) => void
    getZoom: () => number
    easeTo: (options: { zoom: number; duration: number }) => void
    jumpTo: (options: { zoom: number }) => void
    getContainer: () => HTMLElement
  },
  bbox: [number, number, number, number],
  duration: number,
) {
  map.fitBounds(
    [
      [bbox[0], bbox[1]],
      [bbox[2], bbox[3]],
    ],
    { padding: overlayPadding(map.getContainer()), duration: 0, maxZoom: 8 },
  )
  const zoom = map.getZoom() - 1
  if (duration > 0) map.easeTo({ zoom, duration })
  else map.jumpTo({ zoom })
}

function overlayPadding(mapEl: HTMLElement) {
  const shell = mapEl.closest('.spotter-shell')
  if (!shell) return { top: 80, bottom: 200, left: 48, right: 48 }
  const read = (name: string) => {
    const raw = getComputedStyle(shell).getPropertyValue(name).trim()
    if (!raw) return 0
    const probe = document.createElement('div')
    probe.style.cssText = 'position:absolute;visibility:hidden;height:0;pointer-events:none'
    probe.style.width = raw
    shell.appendChild(probe)
    const px = probe.getBoundingClientRect().width
    probe.remove()
    return Number.isFinite(px) ? px : 0
  }
  return {
    top: read('--spotter-header-inset') + 16,
    bottom: read('--spotter-footer-inset') + 16,
    left: read('--spotter-map-inset-left') + 12,
    right: read('--spotter-map-inset-right') + 16,
  }
}

function nearestCheckpointRisk(
  lat: number,
  lng: number,
  checkpoints: Checkpoint[],
): string {
  if (!checkpoints.length) return 'unknown'
  let best = checkpoints[0]
  let bestD = Infinity
  for (const cp of checkpoints) {
    const d = (cp.lat - lat) ** 2 + (cp.lng - lng) ** 2
    if (d < bestD) {
      bestD = d
      best = cp
    }
  }
  return best.risk
}

function routeSimplePolyline(route: RouteOption) {
  return {
    type: 'FeatureCollection' as const,
    features: [
      {
        type: 'Feature' as const,
        properties: {},
        geometry: {
          type: 'LineString' as const,
          coordinates: route.polyline.map(([lat, lng]) => [lng, lat] as [number, number]),
        },
      },
    ],
  }
}

function routeColoredByRisk(route: RouteOption, segmentStep = 1) {
  const features = []
  const step = Math.max(1, segmentStep)
  for (let i = 0; i < route.polyline.length - 1; i += step) {
    const [lat, lng] = route.polyline[i]
    const risk = nearestCheckpointRisk(lat, lng, route.checkpoints)
    features.push({
      type: 'Feature' as const,
      properties: { color: riskColors[risk] ?? riskColors.unknown },
      geometry: {
        type: 'LineString' as const,
        coordinates: [
          [route.polyline[i][1], route.polyline[i][0]],
          [route.polyline[i + 1][1], route.polyline[i + 1][0]],
        ],
      },
    })
  }
  return { type: 'FeatureCollection' as const, features }
}

/** Weather cells are rounded to 0.1°, so a point on the road can sit up to ~0.07° away. Samples drawn beside the road are farther than that. */
const ON_ROUTE_DEG = 0.07

function dist2ToSegment(lat: number, lng: number, a: [number, number], b: [number, number]) {
  const abLat = b[0] - a[0]
  const abLng = b[1] - a[1]
  const len2 = abLat * abLat + abLng * abLng
  if (len2 === 0) {
    const dLat = lat - a[0]
    const dLng = lng - a[1]
    return dLat * dLat + dLng * dLng
  }
  const t = Math.min(1, Math.max(0, ((lat - a[0]) * abLat + (lng - a[1]) * abLng) / len2))
  const dLat = lat - (a[0] + t * abLat)
  const dLng = lng - (a[1] + t * abLng)
  return dLat * dLat + dLng * dLng
}

function onSelectedRoute(lat: number, lng: number, line: [number, number][]) {
  if (!line.length) return false
  const max2 = ON_ROUTE_DEG * ON_ROUTE_DEG
  if (line.length === 1) {
    const dLat = lat - line[0][0]
    const dLng = lng - line[0][1]
    return dLat * dLat + dLng * dLng <= max2
  }
  for (let i = 0; i < line.length - 1; i++) {
    if (dist2ToSegment(lat, lng, line[i], line[i + 1]) <= max2) return true
  }
  return false
}

function heatWeight(
  p: { weight: number; wind?: number; rain?: number; snow?: number },
  layer: HeatmapLayer,
): number {
  if (layer === 'wind') return p.wind ?? p.weight
  if (layer === 'rain') return p.rain ?? p.weight
  if (layer === 'snow') return p.snow ?? p.weight
  return p.weight
}

function heatmapColorExpr(layer: HeatmapLayer): unknown {
  if (layer === 'wind') {
    return [
      'interpolate',
      ['linear'],
      ['heatmap-density'],
      0,
      'rgba(3,169,244,0)',
      0.4,
      'rgba(3,169,244,0.45)',
      0.75,
      'rgba(21,101,192,0.75)',
      1,
      'rgba(13,71,161,0.92)',
    ]
  }
  if (layer === 'rain') {
    return [
      'interpolate',
      ['linear'],
      ['heatmap-density'],
      0,
      'rgba(79,195,247,0)',
      0.45,
      'rgba(2,136,209,0.55)',
      1,
      'rgba(1,87,155,0.9)',
    ]
  }
  if (layer === 'snow') {
    return [
      'interpolate',
      ['linear'],
      ['heatmap-density'],
      0,
      'rgba(236,239,241,0)',
      0.45,
      'rgba(176,190,197,0.65)',
      1,
      'rgba(96,125,139,0.92)',
    ]
  }
  return [
    'interpolate',
    ['linear'],
    ['heatmap-density'],
    0,
    'rgba(46,125,50,0)',
    0.35,
    'rgba(249,168,37,0.55)',
    0.65,
    'rgba(239,108,0,0.8)',
    1,
    'rgba(198,40,40,0.95)',
  ]
}

export function MapView({
  routes,
  selectedId,
  heatmap,
  bbox,
  origin,
  destination,
  departureAt,
  planning,
  planToken,
  decision,
}: Props) {
  const liteMode = useSpotterLiteMode()
  const mapRef = useRef<MapRef>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const syncFrameRaf = useRef(0)
  const [mapReady, setMapReady] = useState(false)
  const [popup, setPopup] = useState<Checkpoint | null>(null)
  const [hourFloat, setHourFloat] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [layer, setLayer] = useState<HeatmapLayer>('composite')
  const hour = Math.round(hourFloat)

  const selected = routes.find((r) => r.id === selectedId) ?? routes[0]

  const maxHour = useMemo(() => {
    if (!heatmap?.time_slices?.length) return 48
    return Math.max(...heatmap.time_slices.map((s) => s.hour_offset))
  }, [heatmap])

  useEffect(() => {
    setHourFloat(0)
    setPlaying(false)
    setPopup(null)
  }, [planToken])

  useEffect(() => {
    if (hourFloat > maxHour) setHourFloat(maxHour)
  }, [hourFloat, maxHour])

  useEffect(() => {
    if (!playing) return
    const stepped = liteMode || window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (stepped) {
      const id = window.setInterval(() => {
        setHourFloat((h) => {
          const step = liteMode ? 0.25 : 1
          const next = h + step
          return next >= maxHour ? 0 : next
        })
      }, liteMode ? 350 : 450)
      return () => window.clearInterval(id)
    }
    let raf = 0
    let last = performance.now()
    const hoursPerSec = 2.2
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      setHourFloat((h) => {
        const next = h + dt * hoursPerSec
        return next >= maxHour ? 0 : next
      })
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [playing, maxHour, liteMode])

  const heatSlice = useMemo(() => {
    if (!heatmap?.time_slices.length) return null
    return (
      heatmap.time_slices.find((s) => s.hour_offset === hour) ??
      heatmap.time_slices[Math.min(hour, heatmap.time_slices.length - 1)]
    )
  }, [heatmap, hour])

  const heatGeo = useMemo(() => {
    if (!heatSlice?.points.length) return null
    let points = heatSlice.points
    if (liteMode && points.length > 160) {
      const stride = Math.ceil(points.length / 160)
      points = points.filter((_, i) => i % stride === 0)
    }
    return {
      type: 'FeatureCollection' as const,
      features: points.map((p) => ({
        type: 'Feature' as const,
        properties: { weight: heatWeight(p, layer) },
        geometry: { type: 'Point' as const, coordinates: [p.lng, p.lat] },
      })),
    }
  }, [heatSlice, layer, liteMode])

  const routeDots = useMemo(() => {
    if (!heatSlice?.points.length || !selected) return null
    const features = heatSlice.points
      .filter((p) => onSelectedRoute(p.lat, p.lng, selected.polyline))
      .map((p) => ({
        type: 'Feature' as const,
        properties: { weight: heatWeight(p, layer) },
        geometry: { type: 'Point' as const, coordinates: [p.lng, p.lat] },
      }))
    if (!features.length) return null
    return { type: 'FeatureCollection' as const, features }
  }, [heatSlice, layer, selected])

  const truckPos = useMemo(() => {
    if (!selected) return null
    return positionAlongRoute(selected, hourFloat)
  }, [selected, hourFloat])

  const simMs = departureAt ? simTimeMs(departureAt, hourFloat) : null

  useEffect(() => {
    const map = mapRef.current?.getMap()
    if (!map || !heatGeo) return
    const apply = () => {
      const src = map.getSource('corridor-heat') as
        | { setData?: (d: typeof heatGeo) => void }
        | undefined
      if (src?.setData) src.setData(heatGeo)
    }
    if (map.isStyleLoaded()) apply()
    else map.once('idle', apply)
  }, [heatGeo])

  useEffect(() => {
    const map = mapRef.current?.getMap()
    if (!map || !routeDots) return
    const apply = () => {
      const src = map.getSource('corridor-route-dots') as
        | { setData?: (d: typeof routeDots) => void }
        | undefined
      if (src?.setData) src.setData(routeDots)
    }
    if (map.isStyleLoaded()) apply()
    else map.once('idle', apply)
  }, [routeDots])

  useEffect(() => {
    const map = mapRef.current?.getMap()
    if (!map) return
    if (liteMode) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) return
    map.easeTo({ pitch: playing ? 22 : 0, duration: playing ? 800 : 600 })
  }, [playing, liteMode])

  useEffect(() => {
    const map = mapRef.current?.getMap()
    if (!map || !bbox) return
    frameCorridor(map, bbox, 800)
  }, [bbox, routes.length])

  useEffect(() => {
    const shell = wrapRef.current?.closest('.spotter-shell')
    if (!(shell instanceof HTMLElement)) return

    const syncMapFrame = () => {
      cancelAnimationFrame(syncFrameRaf.current)
      syncFrameRaf.current = requestAnimationFrame(() => {
        const map = mapRef.current?.getMap()
        if (!map) return
        map.resize()
        if (bbox) frameCorridor(map, bbox, 0)
      })
    }

    window.addEventListener('resize', syncMapFrame)
    window.addEventListener('orientationchange', syncMapFrame)
    const resizeObs = new ResizeObserver(syncMapFrame)
    resizeObs.observe(shell)
    const styleObs = new MutationObserver(syncMapFrame)
    styleObs.observe(shell, { attributes: true, attributeFilter: ['style'] })

    return () => {
      cancelAnimationFrame(syncFrameRaf.current)
      window.removeEventListener('resize', syncMapFrame)
      window.removeEventListener('orientationchange', syncMapFrame)
      resizeObs.disconnect()
      styleObs.disconnect()
    }
  }, [bbox, mapReady])

  const handleMapLoad = () => {
    setMapReady(true)
    const map = mapRef.current?.getMap()
    if (!map) return
    map.resize()
    if (bbox) {
      frameCorridor(map, bbox, 0)
    }
  }

  const validAtLabel = heatSlice?.valid_at
    ? new Date(heatSlice.valid_at).toLocaleString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : null

  const showEmptyHint = routes.length === 0 && !planning

  return (
    <div ref={wrapRef} className="relative h-full min-h-[100dvh] w-full">
      <Map
        ref={mapRef}
        initialViewState={{ longitude: -96.5, latitude: 39.5, zoom: 4, pitch: 0 }}
        mapStyle={getMapStyle()}
        style={{ width: '100%', height: '100%', minHeight: '100dvh' }}
        onLoad={handleMapLoad}
        attributionControl={{ compact: true }}
      >
        <NavigationControl position="top-right" />

        {routes.map((route) => {
          const isSel = route.id === selected?.id
          const segStep =
            liteMode && isSel ? Math.max(1, Math.floor((route.polyline.length - 1) / 72)) : 1
          const geo =
            liteMode && !isSel
              ? routeSimplePolyline(route)
              : routeColoredByRisk(route, liteMode ? segStep : 1)
          return (
            <Source key={route.id} id={`route-${route.id}`} type="geojson" data={geo}>
              <Layer
                id={`route-line-${route.id}`}
                type="line"
                paint={{
                  'line-color':
                    isSel && geo.features.some((f) => f.properties && 'color' in f.properties)
                      ? ['get', 'color']
                      : '#90a4ae',
                  'line-width': isSel ? 6 : 3,
                  'line-opacity': isSel ? 0.95 : 0.4,
                }}
              />
            </Source>
          )
        })}

        {heatGeo && routes.length > 0 && (
          <Source id="corridor-heat" type="geojson" data={heatGeo}>
            <Layer
              id="corridor-heat-layer"
              type="heatmap"
              paint={{
                'heatmap-weight': ['get', 'weight'],
                'heatmap-intensity': layer === 'composite' ? 1.4 : 1.8,
                'heatmap-radius': liteMode
                  ? (['interpolate', ['linear'], ['zoom'], 5, 12, 9, 24, 12, 32] as const)
                  : (['interpolate', ['linear'], ['zoom'], 5, 18, 9, 36, 12, 48] as const),
                'heatmap-opacity': 0.72,
                'heatmap-color': heatmapColorExpr(layer) as [
                  'interpolate',
                  ['linear'],
                  ['heatmap-density'],
                  ...Array<string | number>,
                ],
              }}
            />
          </Source>
        )}

        {routeDots && !liteMode && (
          <Source id="corridor-route-dots" type="geojson" data={routeDots}>
            <Layer
              id="corridor-heat-circles"
              type="circle"
              paint={{
                'circle-radius': ['interpolate', ['linear'], ['get', 'weight'], 0.05, 4, 1, 9],
                'circle-color': [
                  'interpolate',
                  ['linear'],
                  ['get', 'weight'],
                  0.05,
                  '#2e7d32',
                  0.4,
                  '#f9a825',
                  0.7,
                  '#ef6c00',
                  1,
                  '#c62828',
                ],
                'circle-opacity': ['interpolate', ['linear'], ['get', 'weight'], 0.05, 0.35, 1, 0.8],
                'circle-stroke-width': 1,
                'circle-stroke-color': '#ffffff',
              }}
            />
          </Source>
        )}

        {origin && (
          <Marker longitude={origin.lng} latitude={origin.lat} anchor="bottom">
            <MapPin className="size-9 text-[#1565c0] drop-shadow" aria-hidden />
          </Marker>
        )}
        {destination && (
          <Marker longitude={destination.lng} latitude={destination.lat} anchor="bottom">
            <MapPin className="size-9 text-[#ef6c00] drop-shadow" aria-hidden />
          </Marker>
        )}

        {truckPos && selected && (
          <Marker longitude={truckPos.lng} latitude={truckPos.lat} anchor="center">
            <TruckMarker heading={truckPos.heading} playing={playing} color="#0d47a1" />
          </Marker>
        )}

        {selected?.checkpoints.map((cp, idx) => {
          const cpMs = new Date(cp.eta).getTime()
          const vis =
            simMs !== null
              ? checkpointVisual(simMs, cpMs)
              : { opacity: 0.55, scale: 1, pulse: !liteMode }
          const decided = decision != null && sameStop(cp, decision.checkpoint)
          return (
            <Marker
              key={`${cp.lat}-${idx}`}
              longitude={cp.lng}
              latitude={cp.lat}
              anchor="center"
              onClick={(e) => {
                e.originalEvent.stopPropagation()
                setPopup(cp)
              }}
            >
              <div className="relative">
                {decided && (
                  <span className="absolute bottom-full left-1/2 z-10 mb-1 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#0d47a1] px-2 py-0.5 text-[10px] font-semibold text-white shadow-md">
                    {decision.label}
                  </span>
                )}
                <div
                  className={`checkpoint-marker ${vis.pulse && !decided ? 'checkpoint-marker--pulse' : ''}`}
                  style={{
                    width: 12,
                    height: 12,
                    backgroundColor: riskColors[cp.risk] ?? riskColors.unknown,
                    opacity: decided ? 1 : vis.opacity,
                    transform: `scale(${decided ? 1 : vis.scale})`,
                    ['--cp-opacity-min' as string]: String(Math.max(0.28, vis.opacity - 0.18)),
                    ['--cp-opacity-max' as string]: String(Math.min(1, vis.opacity + 0.18)),
                    ['--cp-scale-min' as string]: String(vis.scale),
                  }}
                />
              </div>
            </Marker>
          )
        })}

        {decision &&
          selected &&
          !selected.checkpoints.some((cp) => sameStop(cp, decision.checkpoint)) && (
            <Marker longitude={decision.checkpoint.lng} latitude={decision.checkpoint.lat} anchor="center">
              <div className="relative">
                <span className="absolute bottom-full left-1/2 z-10 mb-1 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#0d47a1] px-2 py-0.5 text-[10px] font-semibold text-white shadow-md">
                  {decision.label}
                </span>
                <div
                  className="checkpoint-marker"
                  style={{
                    width: 12,
                    height: 12,
                    backgroundColor: riskColors[decision.checkpoint.risk] ?? riskColors.unknown,
                  }}
                />
              </div>
            </Marker>
          )}

        {popup && (
          <Popup
            longitude={popup.lng}
            latitude={popup.lat}
            onClose={() => setPopup(null)}
            closeOnClick={false}
            anchor="top"
            maxWidth="280px"
          >
            <div className="p-1 text-sm">
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="font-bold">Checkpoint</span>
                <span
                  className="rounded-full px-2 py-0.5 text-xs font-medium capitalize text-white"
                  style={{ backgroundColor: riskColors[popup.risk] ?? riskColors.unknown }}
                >
                  {popup.risk}
                </span>
              </div>
              <p className="text-xs text-neutral-600">
                ETA {new Date(popup.eta).toLocaleString()}
              </p>
              <p className="mt-1">
                Wind {popup.wind_mph?.toFixed(0) ?? '—'} mph
                {popup.wind_is_gust ? ' (gust)' : ''}
              </p>
              <p>
                Rain {popup.rain_inhr?.toFixed(2) ?? '—'} in/hr · Snow{' '}
                {popup.snow_inhr?.toFixed(2) ?? '—'} in/hr
              </p>
            </div>
          </Popup>
        )}
      </Map>

      {showEmptyHint && <MapEmptyHint />}

      {heatmap && routes.length > 0 && heatSlice && (
        <>
          <RiskLegend layer={layer} liteMode={liteMode} />
          <HeatmapControls
            liteMode={liteMode}
            hour={hourFloat}
            maxHour={maxHour}
            driveHours={selected ? selected.duration_seconds / 3600 : 0}
            validAtLabel={validAtLabel}
            playing={playing}
            layer={layer}
            onHourChange={(h) => {
              setPlaying(false)
              setHourFloat(h)
            }}
            onPlayingChange={setPlaying}
            onLayerChange={setLayer}
          />
        </>
      )}
    </div>
  )
}