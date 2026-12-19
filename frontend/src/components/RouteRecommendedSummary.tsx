import {
  ArrivalStrip,
  PanelCardHeader,
  StatTile,
} from '@/components/routePanelUi'
import { RouteExplanationDialog } from '@/components/RouteExplanationDialog'
import { RouteWinSummary } from '@/components/RouteWinSummary'
import type { PlanTripResponse, RouteOption } from '@/types'
import { arrivalLabel, riskColor } from '@/utils/tripInsights'
import { CalendarClock, ShieldCheck, Star } from 'lucide-react'

interface Props {
  plan: PlanTripResponse
  recommended: RouteOption
  reason: string
  departureAt: string
}

export function RouteRecommendedSummary({ plan, recommended, reason, departureAt }: Props) {
  const s = recommended.summary
  const elevatedMi = s.high_mi + s.severe_mi + s.no_travel_mi
  const riskMilesLabel = elevatedMi > 0 ? `${elevatedMi.toFixed(1)} mi` : 'None'

  return (
    <div className="rounded-xl border border-emerald-500/20 bg-black/10 px-3 py-3">
      <PanelCardHeader
        iconWrapClassName="bg-emerald-500/35"
        icon={<ShieldCheck className="size-4" aria-hidden />}
        eyebrow="Best balance of time & weather"
        title={`Route ${recommended.id} · recommended`}
        badge={
          <span
            className="flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold capitalize text-white"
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