import { RouteExplanationDialog } from '@/components/RouteExplanationDialog'
import { RouteWinSummary } from '@/components/RouteWinSummary'
import { GlassTabs } from '@/components/liquid-glass'
import type { PlanTripResponse, RouteOption } from '@/types'
import {
  arrivalLabel,
  riskColor,
  riskMilesSummary,
  timeDeltaVsRecommended,
  worstCheckpoint,
} from '@/utils/tripInsights'
import { AlertTriangle, Clock, Route, ShieldCheck } from 'lucide-react'

interface Props {
  plan: PlanTripResponse
  routes: RouteOption[]
  selectedId: string | null
  recommendedId: string
  reason: string
  departureAt: string
  onSelect: (id: string) => void
}

export function RouteCards({
  plan,
  routes,
  selectedId,
  recommendedId,
  reason,
  departureAt,
  onSelect,
}: Props) {
  const activeId = selectedId ?? recommendedId
  const recommended = routes.find((r) => r.id === recommendedId) ?? routes[0]
  const active = routes.find((r) => r.id === activeId) ?? recommended
  const worst = active ? worstCheckpoint(active) : null

  return (
    <div className="flex w-full flex-col gap-2.5">
      <div className="flex items-center gap-2">
        <ShieldCheck className="size-4 shrink-0" aria-hidden />
        <h2 className="text-sm font-bold">Your recommendation</h2>
      </div>

      {recommended && (
        <div className="rounded-xl border border-current/15 bg-black/10 px-3 py-2.5">
          <p className="text-[11px] font-semibold tracking-wide uppercase opacity-80">
            Best balance of time &amp; weather
          </p>
          <p className="mt-0.5 text-base font-bold">
            Route {recommended.id} · {recommended.duration_label}
          </p>
          <p className="text-sm opacity-90">
            {recommended.distance_mi} mi · Arrive {arrivalLabel(departureAt, recommended.duration_seconds)}
          </p>
          <RouteWinSummary
            explanation={plan.recommendation_explanation}
            recommended={recommended}
            fallbackReason={reason}
          />
          <div className="mt-2.5">
            <RouteExplanationDialog plan={plan} recommended={recommended} />
          </div>
        </div>
      )}

      <GlassTabs
        aria-label="Compare routes on map"
        value={activeId}
        onValueChange={onSelect}
        size="sm"
        className="w-full"
        highlightClassName="bg-[#0d47a1] text-white"
        options={routes.map((r) => ({
          value: r.id,
          label: `Route ${r.id}`,
        }))}
      />

      {active && (
        <div className="space-y-2 rounded-xl border border-current/10 bg-black/10 px-3 py-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="flex items-center gap-1.5 text-sm font-semibold">
                <Route className="size-3.5" aria-hidden />
                Viewing Route {active.id}
              </p>
              <p className="flex items-center gap-1.5 text-xl font-bold">
                <Clock className="size-4" aria-hidden />
                {active.duration_label}
              </p>
            </div>
            <span
              className="rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize text-white"
              style={{ backgroundColor: riskColor(active.summary.average_risk_label) }}
            >
              {active.summary.average_risk_label} avg
            </span>
          </div>

          <ul className="m-0 list-none space-y-1 p-0 text-sm opacity-90">
            <li>{riskMilesSummary(active)}</li>
            <li>
              Arrival {arrivalLabel(departureAt, active.duration_seconds)}
              {recommended && active.id !== recommended.id && (
                <span className="opacity-75">
                  {' '}
                  ({timeDeltaVsRecommended(active, recommended)})
                </span>
              )}
            </li>
          </ul>

          {worst && (
            <div className="flex gap-2 rounded-lg bg-amber-500/20 px-2.5 py-2 text-sm">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <div>
                <strong className="block">Watch along the route</strong>
                Near mile ~{worst.distance_mi.toFixed(0)} around{' '}
                {new Date(worst.eta).toLocaleTimeString(undefined, {
                  hour: 'numeric',
                  minute: '2-digit',
                })}
                : {worst.risk} risk
                {worst.wind_mph != null ? `, wind ${worst.wind_mph.toFixed(0)} mph` : ''}
                {worst.rain_inhr != null && worst.rain_inhr > 0
                  ? `, rain ${worst.rain_inhr.toFixed(2)} in/hr`
                  : ''}
              </div>
            </div>
          )}
        </div>
      )}

      <p className="text-[11px] opacity-70">Use the timeline to preview weather hour-by-hour.</p>
    </div>
  )
}