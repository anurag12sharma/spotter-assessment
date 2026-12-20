import { RouteActiveSummary } from '@/components/RouteActiveSummary'
import { RouteRecommendedSummary } from '@/components/RouteRecommendedSummary'
import { PanelSectionTitle } from '@/components/routePanelUi'
import { GlassTabs } from '@/components/liquid-glass'
import type { PlanTripResponse, RouteOption } from '@/types'
import { worstCheckpoint } from '@/utils/tripInsights'
import { Map } from 'lucide-react'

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
    <div className="flex w-full flex-col gap-3">
      <header className="flex items-center justify-center gap-2 border-b border-current/10 pb-2.5">
        <Map className="size-4 shrink-0 opacity-90" aria-hidden />
        <h2 className="text-sm font-bold tracking-tight">Your routes</h2>
      </header>

      {recommended && (
        <RouteRecommendedSummary
          plan={plan}
          recommended={recommended}
          reason={reason}
          departureAt={departureAt}
        />
      )}

      <div className="flex flex-col gap-2">
        <PanelSectionTitle>Preview on map</PanelSectionTitle>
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
      </div>

      {active && (
        <RouteActiveSummary
          active={active}
          recommended={recommended}
          departureAt={departureAt}
          worst={worst}
          origin={plan.origin}
          destination={plan.destination}
        />
      )}

      <p className="text-center text-[11px] leading-snug opacity-70">
        Use the timeline below the map to preview weather hour-by-hour.
      </p>
    </div>
  )
}