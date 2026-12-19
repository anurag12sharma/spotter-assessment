import type { Checkpoint, RouteOption } from '@/types'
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