import type { DecisiveFactor, RecommendationExplanation, RouteOption } from '@/types'
import { Cloud, Clock, Gauge, MapPinOff, ShieldAlert, TrendingDown } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

const CRITERION_META: Record<
  string,
  { icon: LucideIcon; winVerb: string; unit: string; lowerIsBetter: boolean }
> = {
  no_travel_mi: {
    icon: MapPinOff,
    winVerb: 'Avoids no-travel zones',
    unit: 'mi',
    lowerIsBetter: true,
  },
  severe_mi: {
    icon: ShieldAlert,
    winVerb: 'Less severe weather',
    unit: 'mi',
    lowerIsBetter: true,
  },
  high_mi: {
    icon: Cloud,
    winVerb: 'Fewer high-risk miles',
    unit: 'mi',
    lowerIsBetter: true,
  },
  average_risk: {
    icon: Gauge,
    winVerb: 'Lower overall hazard',
    unit: 'pts',
    lowerIsBetter: true,
  },
  travel_time_seconds: {
    icon: Clock,
    winVerb: 'Faster drive',
    unit: 'time',
    lowerIsBetter: true,
  },
}

function formatMinutes(totalSeconds: number): string {
  const m = Math.round(totalSeconds / 60)
  const h = Math.floor(m / 60)
  const rem = m % 60
  return h > 0 ? `${h}h ${rem}m` : `${rem} min`
}

function formatDelta(key: string, winner: number, runner: number): string | null {
  const delta = runner - winner
  if (key === 'travel_time_seconds') {
    if (Math.abs(delta) < 60) return null
    const m = Math.round(Math.abs(delta) / 60)
    return `${m} min faster`
  }
  if (Math.abs(delta) < 0.05) return null
  if (key === 'average_risk') {
    return `${delta.toFixed(2)} pts lower`
  }
  return `${delta.toFixed(1)} ${key.includes('_mi') ? 'mi' : ''} less`.trim()
}

function TimeCompare({ decisive }: { decisive: DecisiveFactor }) {
  const w = decisive.winner_value
  const r = decisive.runner_up_value

  return (
    <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2 pt-1">
      <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/20 px-2 py-2.5 text-center">
        <p className="text-[10px] font-semibold tracking-wide uppercase opacity-80">
          Route {decisive.winner_route_id}
        </p>
        <p className="mt-1 text-lg font-bold tabular-nums leading-none">{formatMinutes(w)}</p>
      </div>
      <span className="px-0.5 text-[10px] font-bold uppercase tracking-wider opacity-50">vs</span>
      <div className="rounded-xl border border-current/10 bg-black/15 px-2 py-2.5 text-center">
        <p className="text-[10px] font-semibold tracking-wide uppercase opacity-75">
          Route {decisive.runner_up_route_id}
        </p>
        <p className="mt-1 text-lg font-bold tabular-nums leading-none opacity-90">{formatMinutes(r)}</p>
      </div>
    </div>
  )
}

function MetricCompare({ decisive }: { decisive: DecisiveFactor }) {
  const key = decisive.criterion_key
  const w = decisive.winner_value
  const r = decisive.runner_up_value
  const max = Math.max(w, r, key === 'average_risk' ? 0.5 : 1)
  const wPct = Math.min(100, (w / max) * 100)
  const rPct = Math.min(100, (r / max) * 100)
  const formatVal = (v: number) =>
    key === 'average_risk' ? v.toFixed(2) : `${v.toFixed(1)} mi`

  const cell = (id: string, val: number, pct: number, isWinner: boolean) => (
    <div
      className={`rounded-xl border px-2.5 py-2.5 text-center ${
        isWinner
          ? 'border-emerald-400/35 bg-emerald-500/20'
          : 'border-current/10 bg-black/15'
      }`}
    >
      <p className="text-[10px] font-semibold tracking-wide uppercase opacity-80">Route {id}</p>
      <p className="mt-1 text-base font-bold tabular-nums">{formatVal(val)}</p>
      <div className="relative mx-auto mt-2 h-1.5 w-full max-w-[140px] overflow-hidden rounded-full bg-black/25">
        <span
          className={`absolute inset-y-0 left-0 rounded-full ${isWinner ? 'bg-emerald-400/90' : 'bg-white/40'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )

  return (
    <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2 pt-1">
      {cell(decisive.winner_route_id, w, wPct, true)}
      <span className="px-0.5 text-[10px] font-bold uppercase tracking-wider opacity-50">vs</span>
      {cell(decisive.runner_up_route_id, r, rPct, false)}
    </div>
  )
}

function CompareStrip({ decisive }: { decisive: DecisiveFactor }) {
  const meta = CRITERION_META[decisive.criterion_key]
  if (meta?.unit === 'time') {
    return <TimeCompare decisive={decisive} />
  }
  return <MetricCompare decisive={decisive} />
}

function ExtraEdgePills({
  explanation,
  decisiveKey,
}: {
  explanation: RecommendationExplanation
  decisiveKey: string | undefined
}) {
  const winner = explanation.route_ranking.find((r) => r.route_id === explanation.winner_route_id)
  const runner = explanation.runner_up_route_id
    ? explanation.route_ranking.find((r) => r.route_id === explanation.runner_up_route_id)
    : null
  if (!winner || !runner) return null

  const extras: { label: string }[] = []
  const checks: { key: string; label: string; fmt: (d: number) => string; eps: number }[] = [
    { key: 'severe_mi', label: 'severe mi', fmt: (d) => `${d.toFixed(1)} mi`, eps: 0.05 },
    { key: 'high_mi', label: 'high-risk mi', fmt: (d) => `${d.toFixed(1)} mi`, eps: 0.05 },
    { key: 'travel_time_seconds', label: 'drive time', fmt: (d) => `${Math.round(d / 60)} min`, eps: 30 },
  ]

  for (const c of checks) {
    if (c.key === decisiveKey) continue
    const w = winner[c.key as keyof typeof winner] as number
    const u = runner[c.key as keyof typeof runner] as number
    const delta = u - w
    if (delta > c.eps) {
      extras.push({ label: `Also ${c.fmt(delta)} less ${c.label}` })
    }
    if (extras.length >= 2) break
  }

  if (extras.length === 0) return null

  return (
    <ul className="m-0 flex flex-wrap justify-center gap-1.5 p-0 pt-2">
      {extras.map((e) => (
        <li
          key={e.label}
          className="list-none rounded-full border border-current/15 bg-black/10 px-2.5 py-0.5 text-[11px] font-medium opacity-90"
        >
          {e.label}
        </li>
      ))}
    </ul>
  )
}

interface Props {
  explanation: RecommendationExplanation | undefined
  recommended: RouteOption
  fallbackReason: string
}

export function RouteWinSummary({ explanation, recommended, fallbackReason }: Props) {
  if (!explanation) {
    return <p className="mt-1.5 text-center text-sm leading-snug opacity-90">{fallbackReason}</p>
  }

  const decisive = explanation.decisive_factor
  const runnerId = explanation.runner_up_route_id

  if (!decisive || !runnerId) {
    return (
      <div className="mt-1.5 rounded-lg border border-current/10 bg-black/10 px-3 py-2.5 text-center text-sm">
        <p className="font-semibold">Best match for this departure</p>
        <p className="mt-0.5 text-[12px] opacity-85">
          {recommended.distance_mi} mi · {recommended.duration_label} with{' '}
          {recommended.summary.average_risk_label ?? 'low'} average conditions
        </p>
      </div>
    )
  }

  const meta = CRITERION_META[decisive.criterion_key] ?? {
    icon: TrendingDown,
    winVerb: decisive.criterion_label,
    unit: '',
    lowerIsBetter: true,
  }
  const Icon = meta.icon
  const deltaLabel = formatDelta(decisive.criterion_key, decisive.winner_value, decisive.runner_up_value)

  return (
    <div className="mt-2.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-3">
      <div className="flex items-start justify-between gap-3 border-b border-current/10 pb-3">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-emerald-500/30">
            <Icon className="size-4" aria-hidden />
          </span>
          <div className="min-w-0 text-left">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-400/95">
              Route {decisive.winner_route_id} vs {runnerId}
            </p>
            <p className="mt-0.5 text-sm font-semibold leading-tight">{meta.winVerb}</p>
          </div>
        </div>
        {deltaLabel ? (
          <span className="shrink-0 rounded-full bg-emerald-500/30 px-2.5 py-1 text-center text-[11px] font-bold leading-tight text-emerald-50">
            {deltaLabel}
          </span>
        ) : null}
      </div>

      {!deltaLabel && (
        <p className="pt-2 text-center text-[12px] leading-snug opacity-85">
          Tighter on {decisive.criterion_label.toLowerCase()} than Route {runnerId}
        </p>
      )}

      <CompareStrip decisive={decisive} />

      <ExtraEdgePills explanation={explanation} decisiveKey={decisive.criterion_key} />
    </div>
  )
}