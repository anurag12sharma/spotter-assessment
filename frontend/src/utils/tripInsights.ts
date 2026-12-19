import type { Checkpoint, PlanTripResponse, RouteOption } from '@/types'
import { riskColors } from '@/theme'

const RISK_RANK: Record<string, number> = {
  low: 0,
  moderate: 1,
  high: 2,
  severe: 3,
  no_travel: 4,
  unknown: -1,
}

export function arrivalLabel(departureIso: string, durationSeconds: number): string {
  const at = new Date(departureIso).getTime() + durationSeconds * 1000
  return new Date(at).toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function worstCheckpoint(route: RouteOption): Checkpoint | null {
  let worst: Checkpoint | null = null
  let rank = -1
  for (const cp of route.checkpoints) {
    const r = RISK_RANK[cp.risk] ?? -1
    if (r > rank) {
      rank = r
      worst = cp
    }
  }
  return rank >= 2 ? worst : null
}

export function riskMilesSummary(route: RouteOption): string {
  const s = route.summary
  const bad = s.high_mi + s.severe_mi + s.no_travel_mi
  if (bad <= 0) return 'No high-risk miles flagged'
  return `${bad.toFixed(1)} mi in elevated risk zones`
}

export function timeDeltaVsRecommended(
  route: RouteOption,
  recommended: RouteOption,
): string | null {
  const delta = route.duration_seconds - recommended.duration_seconds
  if (Math.abs(delta) < 60) return null
  const sign = delta > 0 ? '+' : '−'
  const m = Math.round(Math.abs(delta) / 60)
  return `${sign}${m} min vs safest pick`
}

export function riskColor(level: string): string {
  return riskColors[level] ?? riskColors.unknown
}

const TIER_FOR_CRITERION: Record<string, string> = {
  no_travel_mi: 'no_travel',
  severe_mi: 'severe',
  high_mi: 'high',
}

export interface DecidingStop {
  routeId: string
  checkpoint: Checkpoint
  label: string
}

function strongest(checkpoints: Checkpoint[]): Checkpoint | null {
  let best: Checkpoint | null = null
  let score = -1
  for (const cp of checkpoints) {
    const next = (cp.wind_mph ?? 0) + (cp.rain_inhr ?? 0) * 40 + (cp.snow_inhr ?? 0) * 15
    if (next > score) {
      score = next
      best = cp
    }
  }
  return best
}

/** The one stop behind the tie-break, when a weather tier decided the ranking. */
export function decidingStop(plan: PlanTripResponse): DecidingStop | null {
  const factor = plan.recommendation_explanation?.decisive_factor
  if (!factor) return null
  if (factor.criterion_key === 'travel_time_seconds') return null

  const worseId =
    factor.runner_up_value >= factor.winner_value
      ? factor.runner_up_route_id
      : factor.winner_route_id
  const route = plan.routes.find((item) => item.id === worseId)
  if (!route) return null

  const tier = TIER_FOR_CRITERION[factor.criterion_key]
  const pool = tier ? route.checkpoints.filter((cp) => cp.risk === tier) : route.checkpoints
  const checkpoint = strongest(pool.length ? pool : route.checkpoints) ?? worstCheckpoint(route)
  if (!checkpoint) return null

  const onLoser = worseId !== factor.winner_route_id
  return {
    routeId: route.id,
    checkpoint,
    label: onLoser
      ? `Cost Route ${worseId} the pick · mile ${checkpoint.distance_mi.toFixed(0)}`
      : `Counted on Route ${worseId} · mile ${checkpoint.distance_mi.toFixed(0)}`,
  }
}