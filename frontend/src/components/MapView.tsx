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
import { HeatmapControls, type HeatmapLayer } from './HeatmapControls'
import { RiskLegend } from './RiskLegend'
import 'maplibre-gl/dist/maplibre-gl.css'

interface Props {
  routes: RouteOption[]
  selectedId: string | null
  heatmap: HeatmapData | null
  bbox: [number, number, number, number] | null
  origin: Place | null
  destination: Place | null
  planning: boolean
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

export function MapView({
  routes,
  selectedId,
  heatmap,
  bbox,
  origin,
  destination,
  planning,
}: Props) {
  const mapRef = useRef<MapRef>(null)
  const [popup, setPopup] = useState<Checkpoint | null>(null)
  const [hour, setHour] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [layer, setLayer] = useState<HeatmapLayer>('composite')
  const [layerPulse, setLayerPulse] = useState(0)

  const selected = routes.find((r) => r.id === selectedId) ?? routes[0]

  const heatSlice = useMemo(() => {
    if (!heatmap?.time_slices.length) return null
    return (
      heatmap.time_slices.find((s) => s.hour_offset === hour) ??
      heatmap.time_slices[Math.min(hour, heatmap.time_slices.length - 1)]
    )
  }, [heatmap, hour])

  const heatGeo = useMemo(() => {
    if (!heatSlice) return null
    return {
      type: 'FeatureCollection' as const,
      features: heatSlice.points.map((p) => ({
        type: 'Feature' as const,
        properties: { weight: heatWeight(p, layer) },
        geometry: { type: 'Point' as const, coordinates: [p.lng, p.lat] },
      })),
    }
  }, [heatSlice, layer, layerPulse])

  useEffect(() => {
    setLayerPulse((n) => n + 1)
  }, [layer, hour])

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
                  'line-opacity': isSel ? 0.95 : 0.45,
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
                'heatmap-intensity': 1.35,
                'heatmap-radius': 32,
                'heatmap-opacity': 0.7,
                'heatmap-color': [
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
                ],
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

        {selected?.checkpoints.map((cp, idx) => (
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
                width: 12,
                height: 12,
                borderRadius: '50%',
                bgcolor: riskColors[cp.risk] ?? riskColors.unknown,
                border: '2px solid #fff',
                boxShadow: 1,
                cursor: 'pointer',
              }}
            />
          </Marker>
        ))}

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

      {routes.length === 0 && !planning && (
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            display: 'grid',
            placeItems: 'center',
            pointerEvents: 'none',
            background: 'linear-gradient(transparent, rgba(255,255,255,0.35))',
          }}
        >
          <Typography variant="h6" color="text.secondary" sx={{ fontWeight: 500 }}>
            Enter origin & destination, then plan your route
          </Typography>
        </Box>
      )}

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

      {heatmap && routes.length > 0 && (
        <>
          <RiskLegend layer={layer} />
          <HeatmapControls
            hour={hour}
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