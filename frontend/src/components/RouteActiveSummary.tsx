import { GlassButton } from '@/components/liquid-glass'
import { ArrivalStrip, PanelCardHeader, StatTile } from '@/components/routePanelUi'
import type { Checkpoint, Place, RouteOption } from '@/types'
import { buildGoogleMapsDirectionsUrl } from '@/utils/googleMaps'
import {
  arrivalLabel,
  riskColor,
  timeDeltaVsRecommended,
} from '@/utils/tripInsights'
import { AlertTriangle, CalendarClock, ExternalLink, MapPin, Route } from 'lucide-react'

function WatchAlongRoute({ worst }: { worst: Checkpoint }) {
  const time = new Date(worst.eta).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  })
  const conditions = [
    `${worst.risk.replace('_', ' ')} risk`,
    worst.wind_mph != null ? `wind ${worst.wind_mph.toFixed(0)} mph` : null,
    worst.rain_inhr != null && worst.rain_inhr > 0 ? `rain ${worst.rain_inhr.toFixed(2)} in/hr` : null,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <div className="mt-2.5 rounded-xl border border-amber-400/30 bg-amber-500/15 px-3 py-2.5">
      <div className="flex items-start justify-between gap-2 border-b border-amber-400/20 pb-2">
        <div className="flex items-center gap-2">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-amber-500/35">
            <AlertTriangle className="size-4" aria-hidden />
          </span>
          <div className="text-left">
            <p className="text-[10px] font-semibold uppercase tracking-wide opacity-85">Watch along route</p>
            <p className="text-sm font-semibold">Mile ~{worst.distance_mi.toFixed(0)}</p>
          </div>
        </div>
        <span className="shrink-0 rounded-full bg-amber-600/50 px-2 py-0.5 text-[10px] font-bold uppercase">
          {time}
        </span>
      </div>
      <p className="mt-2 text-center text-[12px] leading-snug opacity-90">{conditions}</p>
    </div>
  )
}

interface Props {
  active: RouteOption
  recommended: RouteOption | undefined
  departureAt: string
  worst: Checkpoint | null
  origin: Place
  destination: Place
}

export function RouteActiveSummary({
  active,
  recommended,
  departureAt,
  worst,
  origin,
  destination,
}: Props) {
  const s = active.summary
  const elevatedMi = s.high_mi + s.severe_mi + s.no_travel_mi
  const riskMilesLabel = elevatedMi > 0 ? `${elevatedMi.toFixed(1)} mi` : 'None'
  const comparingRecommended = recommended && active.id !== recommended.id
  const timeDelta =
    comparingRecommended && recommended ? timeDeltaVsRecommended(active, recommended) : null

  return (
    <div className="rounded-xl border border-current/10 bg-black/10 px-3 py-3">
      <PanelCardHeader
        iconWrapClassName="bg-[#0d47a1]/35"
        icon={<Route className="size-4" aria-hidden />}
        eyebrow="Viewing on map"
        title={`Route ${active.id}`}
        badge={
          <span
            className="max-w-[9rem] shrink-0 truncate rounded-full px-2.5 py-1 text-center text-[11px] font-bold capitalize text-white"
            style={{ backgroundColor: riskColor(active.summary.average_risk_label ?? 'unknown') }}
          >
            {active.summary.average_risk_label ?? 'unknown'} avg
          </span>
        }
      />

      <div className="grid grid-cols-3 gap-2 pt-3">
        <StatTile label="Drive" value={active.duration_label} />
        <StatTile label="Distance" value={`${active.distance_mi} mi`} />
        <StatTile label="Elevated" value={riskMilesLabel} />
      </div>

      <GlassButton
        type="button"
        size="sm"
        material="clear"
        className="mt-2.5 w-full"
        icon={<ExternalLink aria-hidden />}
        iconPosition="end"
        aria-label={`Open Route ${active.id} in Google Maps in a new tab`}
        onClick={() => {
          const url = buildGoogleMapsDirectionsUrl({
            origin,
            destination,
            polyline: active.polyline,
          })
          window.open(url, '_blank', 'noopener,noreferrer')
        }}
      >
        Open Route {active.id} in Google Maps
      </GlassButton>

      <ArrivalStrip icon={<CalendarClock className="size-3.5" aria-hidden />}>
        Arrive {arrivalLabel(departureAt, active.duration_seconds)}
        {timeDelta ? (
          <span className="mt-0.5 block font-semibold text-sky-200">{timeDelta}</span>
        ) : null}
      </ArrivalStrip>

      {/* {comparingRecommended && recommended && (
        <div className="mt-2.5 border-t border-current/10 pt-2.5">
          <p className="mb-2 text-center text-[10px] font-semibold uppercase tracking-wide opacity-75">
            Compared to recommended · Route {recommended.id}
          </p>
          <RouteDurationCompare
            left={{
              id: active.id,
              durationSeconds: active.duration_seconds,
              emphasis: 'active',
            }}
            right={{
              id: recommended.id,
              durationSeconds: recommended.duration_seconds,
              emphasis: 'winner',
            }}
          />
        </div>
      )} */}

      {!comparingRecommended && (
        <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-[11px] opacity-75">
          <MapPin className="size-3.5" aria-hidden />
          This is your recommended route
        </p>
      )}

      {worst && <WatchAlongRoute worst={worst} />}
    </div>
  )
}