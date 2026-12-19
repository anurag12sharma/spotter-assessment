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

export interface RankingCriterion {
  key: string
  label: string
  description: string
  unit: string
}

export interface RouteRankingRow {
  route_id: string
  rank: number
  distance_mi: number | null
  duration_label?: string
  checkpoint_count: number
  no_travel_mi: number
  severe_mi: number
  high_mi: number
  moderate_mi?: number
  low_mi?: number
  unknown_mi?: number
  average_risk: number | null
  average_risk_label?: string
  travel_time_seconds: number
}

export interface DecisiveFactor {
  criterion_key: string
  criterion_label: string
  winner_route_id: string
  runner_up_route_id: string
  winner_value: number
  runner_up_value: number
  summary: string
}

export interface RecommendationExplanation {
  winner_route_id: string
  runner_up_route_id: string | null
  decisive_factor: DecisiveFactor | null
  route_ranking: RouteRankingRow[]
  ranking_criteria: RankingCriterion[]
  thresholds: {
    wind_mph: Record<string, number>
    rain_inhr: Record<string, number>
    snow_inhr: Record<string, number>
    load_rules: string[]
    composite: string
  }
  calculations: { id: string; title: string; detail: string }[]
  inputs: {
    load_weight_lb: number
    empty_truck_lb: number
    gross_vehicle_weight_lb: number
    here_vehicle_weight_kg: number
    checkpoint_interval_mi: number
    routing_source: string
    weather_source: string
  }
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
  recommendation_explanation?: RecommendationExplanation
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