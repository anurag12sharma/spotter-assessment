export type RiskLevel =
  | 'low'
  | 'moderate'
  | 'high'
  | 'severe'
  | 'no_travel'
  | 'unknown'

export interface Place {
  lat: number
  lng: number
  label: string
}

export interface Checkpoint {
  lat: number
  lng: number
  distance_mi: number
  eta: string
  risk: RiskLevel
  weather_status: string
  wind_mph?: number
  wind_is_gust: boolean
  rain_inhr?: number
  snow_inhr?: number
  components: {
    wind?: string
    rain?: string
    snow?: string
  }
}

export interface RouteSummary {
  no_travel_mi: number
  severe_mi: number
  high_mi: number
  moderate_mi: number
  low_mi: number
  unknown_mi: number
  average_risk: number | null
  average_risk_label: string
}

export interface RouteOption {
  id: string
  distance_mi: number
  duration_seconds: number
  duration_label: string
  polyline: [number, number][]
  checkpoints: Checkpoint[]
  summary: RouteSummary
}

export interface HeatmapPoint {
  lat: number
  lng: number
  weight: number
  wind?: number
  rain?: number
  snow?: number
}

export interface HeatmapSlice {
  hour_offset: number
  valid_at: string
  points: HeatmapPoint[]
}

export interface HeatmapData {
  lat_min: number
  lat_max: number
  lng_min: number
  lng_max: number
  step: number
  time_slices: HeatmapSlice[]
}

export interface PlanTripResponse {
  origin: Place
  destination: Place
  departure_at: string
  load_weight_lb: number
  checkpoint_interval_mi: number
  routes: RouteOption[]
  recommended_route_id: string
  recommendation_reason: string
  corridor_bbox: [number, number, number, number]
  heatmap: HeatmapData | null
  mock?: boolean
}

export interface AutosuggestItem {
  id: string
  label: string
  lat: number
  lng: number
}