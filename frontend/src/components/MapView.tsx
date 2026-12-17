import { Box, Paper, Typography } from '@mui/material'
import { useMemo, useState } from 'react'
import Map, {
  Layer,
  Marker,
  NavigationControl,
  Popup,
  Source,
} from 'react-map-gl/maplibre'
import type { Checkpoint, HeatmapData, RouteOption } from '../types'
import { riskColors } from '../theme'
import { HeatmapControls, type HeatmapLayer } from './HeatmapControls'
import 'maplibre-gl/dist/maplibre-gl.css'

const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty'

interface Props {
  routes: RouteOption[]
  selectedId: string | null
  heatmap: HeatmapData | null
  bbox: [number, number, number, number] | null
}

function routeGeoJson(route: RouteOption, selected: boolean) {
  return {
    type: 'FeatureCollection' as const,
    features: route.polyline.map((coord, idx, arr) => {
      if (idx === arr.length - 1) return null
      const cp = route.checkpoints.find(
        (c) =>
          Math.abs(c.lat - coord[0]) < 0.5 && Math.abs(c.lng - coord[1]) < 0.5,
      )
      const risk = cp?.risk ?? 'low'
      return {
        type: 'Feature' as const,
        properties: {
          risk,
          color: riskColors[risk] ?? riskColors.low,
          width: selected ? 6 : 3,
          opacity: selected ? 1 : 0.45,
        },
        geometry: {
          type: 'LineString' as const,
          coordinates: [
            [coord[1], coord[0]],
            [arr[idx + 1][1], arr[idx + 1][0]],
          ],
        },
      }
    }).filter(Boolean),
  }
}

type LineFeature = {
  type: 'Feature'
  properties: { color: string }
  geometry: { type: 'LineString'; coordinates: [number, number][] }
}

function selectedRouteColored(route: RouteOption) {
  const features: LineFeature[] = []
  const cps = route.checkpoints
  for (let i = 0; i < route.polyline.length - 1; i++) {
    const risk = cps[Math.min(i, Math.max(cps.length - 1, 0))]?.risk ?? 'unknown'
    features.push({
      type: 'Feature',
      properties: { color: riskColors[risk] ?? riskColors.unknown },
      geometry: {
        type: 'LineString',
        coordinates: [
          [route.polyline[i][1], route.polyline[i][0]],
          [route.polyline[i + 1][1], route.polyline[i + 1][0]],
        ],
      },
    })
  }
  return { type: 'FeatureCollection' as const, features }
}

export function MapView({ routes, selectedId, heatmap, bbox }: Props) {
  const [popup, setPopup] = useState<Checkpoint | null>(null)
  const [hour, setHour] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [layer, setLayer] = useState<HeatmapLayer>('composite')

  const selected = routes.find((r) => r.id === selectedId) ?? routes[0]

  const initialView = useMemo(() => {
    if (bbox) {
      const [west, south, east, north] = bbox
      return {
        longitude: (west + east) / 2,
        latitude: (south + north) / 2,
        zoom: 5.5,
      }
    }
    return { longitude: -87.6, latitude: 40.8, zoom: 5.5 }
  }, [bbox])

  const heatSlice = heatmap?.time_slices.find((s) => s.hour_offset === hour)

  const heatGeo = useMemo(() => {
    if (!heatSlice) return null
    return {
      type: 'FeatureCollection' as const,
      features: heatSlice.points.map((p) => ({
        type: 'Feature' as const,
        properties: { weight: p.weight },
        geometry: { type: 'Point' as const, coordinates: [p.lng, p.lat] },
      })),
    }
  }, [heatSlice])

  if (!routes.length) {
    return (
      <Paper sx={{ height: '100%', display: 'grid', placeItems: 'center' }}>
        <Typography color="text.secondary">Plan a trip to see routes on the map</Typography>
      </Paper>
    )
  }

  return (
    <Box sx={{ position: 'relative', height: '100%', minHeight: 420 }}>
      <Map
        initialViewState={initialView}
        mapStyle={MAP_STYLE}
        style={{ width: '100%', height: '100%' }}
      >
        <NavigationControl position="top-right" />

        {routes.map((route) => {
          const isSel = route.id === selected?.id
          if (isSel) {
            const geo = selectedRouteColored(route)
            return (
              <Source key={route.id} id={`route-${route.id}`} type="geojson" data={geo}>
                <Layer
                  id={`route-line-${route.id}`}
                  type="line"
                  paint={{
                    'line-color': ['get', 'color'],
                    'line-width': 6,
                  }}
                />
              </Source>
            )
          }
          const geo = routeGeoJson(route, false)
          return (
            <Source key={route.id} id={`route-${route.id}`} type="geojson" data={geo}>
              <Layer
                id={`route-line-${route.id}`}
                type="line"
                paint={{
                  'line-color': '#90a4ae',
                  'line-width': 3,
                  'line-opacity': 0.5,
                }}
              />
            </Source>
          )
        })}

        {heatGeo && (
          <Source id="corridor-heat" type="geojson" data={heatGeo}>
            <Layer
              id="corridor-heat-layer"
              type="heatmap"
              paint={{
                'heatmap-weight': ['get', 'weight'],
                'heatmap-intensity': 1.2,
                'heatmap-radius': 28,
                'heatmap-opacity': 0.65,
                'heatmap-color': [
                  'interpolate',
                  ['linear'],
                  ['heatmap-density'],
                  0,
                  'rgba(46,125,50,0)',
                  0.4,
                  'rgba(249,168,37,0.6)',
                  0.7,
                  'rgba(239,108,0,0.75)',
                  1,
                  'rgba(198,40,40,0.9)',
                ],
              }}
            />
          </Source>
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
          >
            <Typography variant="subtitle2">Checkpoint</Typography>
            <Typography variant="caption" component="div">
              ETA {new Date(popup.eta).toLocaleString()}
            </Typography>
            <Typography variant="caption" component="div">
              Risk: {popup.risk}
            </Typography>
            <Typography variant="caption" component="div">
              Wind {popup.wind_mph?.toFixed(0) ?? '—'} mph
              {popup.wind_is_gust ? ' gust' : ''}
            </Typography>
            <Typography variant="caption" component="div">
              Rain {popup.rain_inhr?.toFixed(2) ?? '—'} in/hr · Snow{' '}
              {popup.snow_inhr?.toFixed(2) ?? '—'} in/hr
            </Typography>
          </Popup>
        )}
      </Map>

      {heatmap && (
        <HeatmapControls
          hour={hour}
          playing={playing}
          layer={layer}
          onHourChange={setHour}
          onPlayingChange={setPlaying}
          onLayerChange={setLayer}
        />
      )}
    </Box>
  )
}