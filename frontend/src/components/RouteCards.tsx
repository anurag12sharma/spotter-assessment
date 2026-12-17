import type { RouteOption } from '@/types'
import { riskColors } from '@/theme'
import { GlassBadge, GlassTabs } from '@/components/liquid-glass'
import { CheckCircle2 } from 'lucide-react'

interface Props {
  routes: RouteOption[]
  selectedId: string | null
  recommendedId: string
  reason: string
  onSelect: (id: string) => void
}

function riskBar(route: RouteOption) {
  const s = route.summary
  const total =
    s.severe_mi + s.high_mi + s.moderate_mi + s.low_mi + s.unknown_mi + s.no_travel_mi || 1
  return [
    { key: 'severe', pct: (s.severe_mi / total) * 100, color: riskColors.severe },
    { key: 'high', pct: (s.high_mi / total) * 100, color: riskColors.high },
    { key: 'mod', pct: (s.moderate_mi / total) * 100, color: riskColors.moderate },
  ]
}

export function RouteCards({
  routes,
  selectedId,
  recommendedId,
  reason,
  onSelect,
}: Props) {
  const activeId = selectedId ?? routes[0]?.id ?? null
  const active = routes.find((r) => r.id === activeId) ?? routes[0]

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <h2 className="text-lg font-bold text-neutral-900">Route comparison</h2>
      <p className="rounded-xl bg-[#0d47a1]/8 px-3 py-2 text-sm text-neutral-700">{reason}</p>

      <GlassTabs
        aria-label="Select route"
        value={activeId}
        onValueChange={onSelect}
        highlightClassName="bg-white shadow-sm"
        className="w-full"
        options={routes.map((r) => ({
          value: r.id,
          label: (
            <span className="flex items-center gap-1">
              Route {r.id}
              {r.id === recommendedId && (
                <CheckCircle2 className="size-3.5 text-[#0d47a1]" aria-hidden />
              )}
            </span>
          ),
        }))}
      />

      {active && (
        <div className="min-h-0 flex-1 overflow-y-auto rounded-2xl bg-white/40 p-3">
          <div className="mb-2 flex items-start justify-between gap-2">
            <div>
              <p className="text-2xl font-bold text-[#0d47a1]">{active.duration_label}</p>
              <p className="text-sm text-neutral-600">{active.distance_mi} mi</p>
            </div>
            {active.id === recommendedId && (
              <GlassBadge className="text-xs">Recommended</GlassBadge>
            )}
          </div>
          <p className="mb-3 text-sm font-semibold capitalize text-neutral-800">
            Avg {active.summary.average_risk_label} risk
          </p>
          <div className="flex h-2 overflow-hidden rounded-full bg-neutral-200">
            {riskBar(active).map((seg) => (
              <div
                key={seg.key}
                style={{ width: `${seg.pct}%`, backgroundColor: seg.color }}
                title={seg.key}
              />
            ))}
          </div>
          <ul className="mt-4 space-y-1 text-sm text-neutral-600">
            <li>Low risk: {active.summary.low_mi} mi</li>
            <li>Moderate: {active.summary.moderate_mi} mi</li>
            <li>High: {active.summary.high_mi} mi</li>
            <li>Severe: {active.summary.severe_mi} mi</li>
          </ul>
        </div>
      )}
    </div>
  )
}