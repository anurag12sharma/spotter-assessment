import { PanelCardHeader } from '@/components/routePanelUi'
import { RouteExplanationDialog } from '@/components/RouteExplanationDialog'
import { RouteWinSummary } from '@/components/RouteWinSummary'
import type { PlanTripResponse, RouteOption } from '@/types'
import { riskColor } from '@/utils/tripInsights'
import { ShieldCheck, Star } from 'lucide-react'

interface Props {
  plan: PlanTripResponse
  recommended: RouteOption
  reason: string
  departureAt: string
}

export function RouteRecommendedSummary({ plan, recommended, reason }: Props) {
  return (
    <div className="rounded-xl border border-emerald-500/20 bg-black/10 px-3 py-3">
      <PanelCardHeader
        iconWrapClassName="bg-emerald-500/35"
        icon={<ShieldCheck className="size-4" aria-hidden />}
        eyebrow="Best balance of time & weather"
        title={`Route ${recommended.id} · recommended`}
        badge={
          <span
            className="flex max-w-[10rem] shrink-0 items-center gap-1 truncate rounded-full px-2.5 py-1 text-[11px] font-bold capitalize text-white"
            style={{
              backgroundColor: riskColor(recommended.summary.average_risk_label ?? 'unknown'),
            }}
          >
            <Star className="size-3 fill-current" aria-hidden />
            {recommended.summary.average_risk_label ?? 'unknown'} avg
          </span>
        }
      />

      {/* <div className="grid grid-cols-3 gap-2 pt-3">
        <StatTile label="Drive" value={recommended.duration_label} />
        <StatTile label="Distance" value={`${recommended.distance_mi} mi`} />
        <StatTile label="Elevated" value={riskMilesLabel} />
      </div>

      <ArrivalStrip icon={<CalendarClock className="size-3.5" aria-hidden />}>
        Arrive {arrivalLabel(departureAt, recommended.duration_seconds)}
      </ArrivalStrip> */}

      <RouteWinSummary
        explanation={plan.recommendation_explanation}
        recommended={recommended}
        fallbackReason={reason}
      />

      <div className="mt-3 border-t border-current/10 pt-3">
        <RouteExplanationDialog plan={plan} recommended={recommended} triggerClassName="w-full" />
      </div>
    </div>
  )
}