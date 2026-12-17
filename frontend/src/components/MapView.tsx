import LocalShippingIcon from '@mui/icons-material/LocalShipping'
import PlaceIcon from '@mui/icons-material/Place'
import {
  Box,
  Card,
  CardContent,
  Chip,
  LinearProgress,
  Stack,
  Typography,
} from '@mui/material'
import type { MapRef } from 'react-map-gl/maplibre'
import { useEffect, useMemo, useRef, useState } from 'react'
import Map, { Layer, Marker, NavigationControl, Popup, Source } from 'react-map-gl/maplibre'
import { getMapStyle } from '../mapStyle'
import type { Checkpoint, HeatmapData, Place, RouteOption } from '../types'
import { riskColors } from '../theme'
import { positionAlongRoute, simTimeMs } from '../utils/routePosition'
import { HeatmapControls, type HeatmapLayer } from './HeatmapControls'
import { MapEmptyHint } from './MapEmptyHint'
import { RiskLegend } from './RiskLegend'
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

function routeColoredByRisk(route: RouteOption) {
  const features = []
  for (let i = 0; i < route.polyline.length - 1; i++) {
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
}: Props) {
  const mapRef = useRef<MapRef>(null)
  const [popup, setPopup] = useState<Checkpoint | null>(null)
  const [hour, setHour] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [layer, setLayer] = useState<HeatmapLayer>('composite')

  const selected = routes.find((r) => r.id === selectedId) ?? routes[0]

  const maxHour = useMemo(() => {
    if (!heatmap?.time_slices?.length) return 48
    return Math.max(...heatmap.time_slices.map((s) => s.hour_offset))
  }, [heatmap])

  useEffect(() => {
    setHour(0)
    setPlaying(false)
    setPopup(null)
  }, [planToken])

  useEffect(() => {
    if (hour > maxHour) setHour(maxHour)
  }, [hour, maxHour])

  const heatSlice = useMemo(() => {
    if (!heatmap?.time_slices.length) return null
    return (
      heatmap.time_slices.find((s) => s.hour_offset === hour) ??
      heatmap.time_slices[Math.min(hour, heatmap.time_slices.length - 1)]
    )
  }, [heatmap, hour])

  const heatGeo = useMemo(() => {
    if (!heatSlice?.points.length) return null
    return {
      type: 'FeatureCollection' as const,
      features: heatSlice.points.map((p) => ({
        type: 'Feature' as const,
        properties: { weight: heatWeight(p, layer) },
        geometry: { type: 'Point' as const, coordinates: [p.lng, p.lat] },
      })),
    }
  }, [heatSlice, layer])

  const heatSourceKey = `corridor-heat-${hour}-${layer}-${heatSlice?.valid_at ?? ''}`

  const truckPos = useMemo(() => {
    if (!selected) return null
    return positionAlongRoute(selected, hour)
  }, [selected, hour])

  const simMs = departureAt ? simTimeMs(departureAt, hour) : null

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
  }, [heatGeo, heatSourceKey])

  useEffect(() => {
    const map = mapRef.current?.getMap()
    if (!map || !bbox) return
    map.fitBounds(
      [
        [bbox[0], bbox[1]],
        [bbox[2], bbox[3]],
      ],
      { padding: 48, duration: 800, maxZoom: 9 },
    )
  }, [bbox, routes.length])

  const handleMapLoad = () => {
    const map = mapRef.current?.getMap()
    if (!map) return
    map.resize()
    if (bbox) {
      map.fitBounds(
        [
          [bbox[0], bbox[1]],
          [bbox[2], bbox[3]],
        ],
        { padding: 48, duration: 0, maxZoom: 9 },
      )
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
    <Box sx={{ position: 'relative', flex: 1, width: '100%', minHeight: 420 }}>
      <Map
        ref={mapRef}
        initialViewState={{ longitude: -96.5, latitude: 39.5, zoom: 4 }}
        mapStyle={getMapStyle()}
        style={{ width: '100%', height: '100%', minHeight: 420 }}
        onLoad={handleMapLoad}
        attributionControl={{ compact: true }}
      >
        <NavigationControl position="top-right" />

        {routes.map((route) => {
          const isSel = route.id === selected?.id
          const geo = routeColoredByRisk(route)
          return (
            <Source key={route.id} id={`route-${route.id}`} type="geojson" data={geo}>
              <Layer
                id={`route-line-${route.id}`}
                type="line"
                paint={{
                  'line-color': isSel ? ['get', 'color'] : '#90a4ae',
                  'line-width': isSel ? 6 : 3,
                  'line-opacity': isSel ? 0.95 : 0.4,
                }}
              />
            </Source>
          )
        })}

        {heatGeo && routes.length > 0 && (
          <Source key={heatSourceKey} id="corridor-heat" type="geojson" data={heatGeo}>
            <Layer
              id="corridor-heat-layer"
              type="heatmap"
              paint={{
                'heatmap-weight': ['get', 'weight'],
                'heatmap-intensity': layer === 'composite' ? 1.4 : 1.8,
                'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 5, 18, 9, 36, 12, 48],
                'heatmap-opacity': 0.72,
                'heatmap-color': heatmapColorExpr(layer) as [
                  'interpolate',
                  ['linear'],
                  ['heatmap-density'],
                  ...Array<string | number>,
                ],
              }}
            />
            <Layer
              id="corridor-heat-circles"
              type="circle"
              paint={{
                'circle-radius': [
                  'interpolate',
                  ['linear'],
                  ['get', 'weight'],
                  0.05,
                  6,
                  1,
                  22,
                ],
                'circle-color': layer === 'snow' ? '#90a4ae' : layer === 'rain' ? '#0288d1' : layer === 'wind' ? '#1565c0' : '#ef6c00',
                'circle-opacity': 0.55,
                'circle-stroke-width': 1,
                'circle-stroke-color': '#ffffff',
              }}
            />
          </Source>
        )}

        {origin && (
          <Marker longitude={origin.lng} latitude={origin.lat} anchor="bottom">
            <PlaceIcon sx={{ color: '#1565c0', fontSize: 36 }} />
          </Marker>
        )}
        {destination && (
          <Marker longitude={destination.lng} latitude={destination.lat} anchor="bottom">
            <PlaceIcon sx={{ color: '#ef6c00', fontSize: 36 }} />
          </Marker>
        )}

        {truckPos && selected && (
          <Marker longitude={truckPos.lng} latitude={truckPos.lat} anchor="center">
            <Box
              sx={{
                bgcolor: '#0d47a1',
                color: '#fff',
                borderRadius: '50%',
                width: 40,
                height: 40,
                display: 'grid',
                placeItems: 'center',
                border: '3px solid #fff',
                boxShadow: '0 4px 14px rgba(13,71,161,0.45)',
                transition: 'transform 0.35s ease',
              }}
            >
              <LocalShippingIcon />
            </Box>
          </Marker>
        )}

        {selected?.checkpoints.map((cp, idx) => {
          const cpMs = new Date(cp.eta).getTime()
          const reached = simMs !== null && cpMs <= simMs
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
              <Box
                sx={{
                  width: reached ? 14 : 11,
                  height: reached ? 14 : 11,
                  borderRadius: '50%',
                  bgcolor: riskColors[cp.risk] ?? riskColors.unknown,
                  border: '2px solid #fff',
                  boxShadow: reached ? 2 : 0,
                  opacity: reached ? 1 : 0.55,
                  cursor: 'pointer',
                  transition: 'all 0.25s ease',
                }}
              />
            </Marker>
          )
        })}

        {popup && (
          <Popup
            longitude={popup.lng}
            latitude={popup.lat}
            onClose={() => setPopup(null)}
            closeOnClick={false}
            anchor="top"
            maxWidth="280px"
          >
            <Card variant="outlined" sx={{ border: 0, boxShadow: 'none' }}>
              <CardContent sx={{ py: 1, '&:last-child': { pb: 1 } }}>
                <Stack
                  direction="row"
                  sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}
                >
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                    Checkpoint
                  </Typography>
                  <Chip
                    size="small"
                    label={popup.risk}
                    sx={{
                      bgcolor: riskColors[popup.risk] ?? riskColors.unknown,
                      color: '#fff',
                      textTransform: 'capitalize',
                    }}
                  />
                </Stack>
                <Typography variant="caption" component="div" color="text.secondary">
                  ETA {new Date(popup.eta).toLocaleString()}
                </Typography>
                <Typography variant="body2" sx={{ mt: 0.5 }}>
                  Wind {popup.wind_mph?.toFixed(0) ?? '—'} mph
                  {popup.wind_is_gust ? ' (gust)' : ''}
                </Typography>
                <Typography variant="body2">
                  Rain {popup.rain_inhr?.toFixed(2) ?? '—'} in/hr · Snow{' '}
                  {popup.snow_inhr?.toFixed(2) ?? '—'} in/hr
                </Typography>
              </CardContent>
            </Card>
          </Popup>
        )}
      </Map>

      {showEmptyHint && <MapEmptyHint />}

      {planning && (
        <Box
          sx={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 0,
            p: 2,
            bgcolor: 'rgba(13,27,42,0.75)',
            color: '#fff',
            zIndex: 3,
          }}
        >
          <Typography variant="body2" sx={{ mb: 1 }}>
            Fetching truck routes and sampling weather at checkpoints…
          </Typography>
          <LinearProgress color="secondary" />
        </Box>
      )}

      {heatmap && routes.length > 0 && heatSlice && (
        <>
          <RiskLegend layer={layer} />
          <HeatmapControls
            hour={hour}
            maxHour={maxHour}
            validAtLabel={validAtLabel}
            playing={playing}
            layer={layer}
            onHourChange={setHour}
            onPlayingChange={setPlaying}
            onLayerChange={setLayer}
          />
        </>
      )}
    </Box>
  )
}