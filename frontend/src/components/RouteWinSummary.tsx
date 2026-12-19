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

function CompareBars({
  decisive,
}: {
  decisive: DecisiveFactor
}) {
  const key = decisive.criterion_key
  const w = decisive.winner_value
  const r = decisive.runner_up_value
  const meta = CRITERION_META[key]
  if (!meta || meta.unit === 'time') {
    return (
      <div className="mt-2 grid grid-cols-2 gap-2 text-center text-[12px]">
        <div className="rounded-lg bg-emerald-500/25 px-2 py-1.5">
          <p className="text-[10px] font-semibold uppercase opacity-75">Route {decisive.winner_route_id}</p>
          <p className="mt-0.5 text-sm font-bold tabular-nums">{formatMinutes(w)}</p>
        </div>
        <div className="rounded-lg bg-black/15 px-2 py-1.5">
          <p className="text-[10px] font-semibold uppercase opacity-75">
            Route {decisive.runner_up_route_id}
          </p>
          <p className="mt-0.5 text-sm font-bold tabular-nums opacity-90">{formatMinutes(r)}</p>
        </div>
      </div>
    )
  }

  const max = Math.max(w, r, key === 'average_risk' ? 0.5 : 1)
  const wPct = Math.min(100, (w / max) * 100)
  const rPct = Math.min(100, (r / max) * 100)

  const formatVal = (v: number) =>
    key === 'average_risk' ? v.toFixed(2) : `${v.toFixed(1)} mi`

  return (
    <div className="mt-2 space-y-2">
      {(
        [
          [decisive.winner_route_id, w, wPct, true],
          [decisive.runner_up_route_id, r, rPct, false],
        ] as const
      ).map(([id, val, pct, isWinner]) => (
        <div key={id} className="flex items-center gap-2 text-[12px]">
          <span className={`w-7 shrink-0 font-semibold ${isWinner ? '' : 'opacity-75'}`}>{id}</span>
          <div className="relative h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-black/20">
            <span
              className={`absolute inset-y-0 left-0 rounded-full ${isWinner ? 'bg-emerald-400/90' : 'bg-white/35'}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className={`w-14 shrink-0 text-right tabular-nums ${isWinner ? 'font-semibold' : 'opacity-80'}`}>
            {formatVal(val)}
          </span>
        </div>
      ))}
    </div>
  )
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
    <ul className="m-0 mt-2 flex flex-wrap gap-1.5 p-0">
      {extras.map((e) => (
        <li
          key={e.label}
          className="list-none rounded-full border border-current/15 bg-black/10 px-2 py-0.5 text-[11px] font-medium opacity-90"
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
    return <p className="mt-1.5 text-sm leading-snug opacity-90">{fallbackReason}</p>
  }

  const decisive = explanation.decisive_factor
  const runnerId = explanation.runner_up_route_id

  if (!decisive || !runnerId) {
    return (
      <div className="mt-1.5 rounded-lg border border-current/10 bg-black/10 px-2.5 py-2 text-sm">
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
    <div className="mt-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-2">
      <div className="flex items-start gap-2">
        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/30">
          <Icon className="size-3.5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-400/95">
            Why Route {decisive.winner_route_id} beats {runnerId}
          </p>
          <p className="mt-0.5 text-sm font-semibold leading-snug">{meta.winVerb}</p>
          {deltaLabel ? (
            <p className="mt-1 inline-flex items-center rounded-full bg-emerald-500/25 px-2 py-0.5 text-[12px] font-semibold text-emerald-100">
              {deltaLabel}
            </p>
          ) : (
            <p className="mt-0.5 text-[12px] leading-snug opacity-85">
              Tighter on {decisive.criterion_label.toLowerCase()} than Route {runnerId}
            </p>
          )}
        </div>
      </div>

      <CompareBars decisive={decisive} />

      <ExtraEdgePills explanation={explanation} decisiveKey={decisive.criterion_key} />
    </div>
  )
}