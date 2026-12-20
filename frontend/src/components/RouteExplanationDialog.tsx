import { GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogDescription, GlassDialogTitle, GlassDialogTrigger } from '@/components/liquid-glass/glass-dialog'
import type { PlanTripResponse, RecommendationExplanation, RouteOption } from '@/types'
import { riskColor } from '@/utils/tripInsights'
import { Info } from 'lucide-react'

interface Props {
  plan: PlanTripResponse
  recommended: RouteOption
  triggerClassName?: string
}

function formatCriterionValue(key: string, value: number | null | undefined): string {
  if (value == null) return '—'
  if (key === 'travel_time_seconds') {
    const m = Math.round(value / 60)
    const h = Math.floor(m / 60)
    const rem = m % 60
    return h > 0 ? `${h}h ${rem}m` : `${rem}m`
  }
  if (key === 'average_risk') return value.toFixed(2)
  return `${value.toFixed(1)} mi`
}

function CheckpointExample({ route }: { route: RouteOption }) {
  const sample =
    route.checkpoints.find((cp) => cp.risk !== 'low' && cp.risk !== 'unknown') ??
    route.checkpoints[0]
  if (!sample) return null

  const windNote = sample.wind_is_gust ? 'gust' : 'sustained'

  return (
    <div className="rounded-lg border border-current/10 bg-black/10 px-3 py-2.5 text-sm">
      <p className="text-[11px] font-semibold uppercase tracking-wide opacity-75">
        Example checkpoint (Route {route.id})
      </p>
      <ul className="m-0 mt-1.5 list-none space-y-1 p-0 opacity-90">
        <li>
          Mile ~{sample.distance_mi.toFixed(0)} · ETA{' '}
          {new Date(sample.eta).toLocaleString(undefined, {
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
          })}
        </li>
        <li>
          Weather:{' '}
          {sample.wind_mph != null ? `${sample.wind_mph.toFixed(0)} mph ${windNote}` : 'wind n/a'}
          {sample.rain_inhr != null ? ` · rain ${sample.rain_inhr.toFixed(2)} in/hr` : ''}
          {sample.snow_inhr != null && sample.snow_inhr > 0
            ? ` · snow ${sample.snow_inhr.toFixed(2)} in/hr`
            : ''}
        </li>
        <li>
          Component tiers: wind {sample.components.wind ?? '—'}, rain {sample.components.rain ?? '—'},
          snow {sample.components.snow ?? '—'} → composite{' '}
          <span
            className="rounded px-1 py-0.5 text-[11px] font-semibold capitalize text-white"
            style={{ backgroundColor: riskColor(sample.risk) }}
          >
            {sample.risk.replace('_', ' ')}
          </span>
        </li>
      </ul>
    </div>
  )
}

function ExplanationBody({ recommended, explanation }: { recommended: RouteOption; explanation: RecommendationExplanation }) {
  const decisive = explanation.decisive_factor
  const rowById = Object.fromEntries(explanation.route_ranking.map((r) => [r.route_id, r]))

  return (
    <div className="max-h-[min(70vh,640px)] space-y-4 overflow-y-auto pr-1 text-left text-sm">
      <div className="rounded-xl border border-current/10 bg-black/10 px-3 py-2.5">
        <p className="text-[11px] font-semibold uppercase tracking-wide opacity-75">Trip inputs</p>
        <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="opacity-70">Load</dt>
          <dd>{explanation.inputs.load_weight_lb.toLocaleString()} lb cargo</dd>
          <dt className="opacity-70">Gross weight (HERE)</dt>
          <dd>
            {explanation.inputs.gross_vehicle_weight_lb.toLocaleString()} lb (
            {explanation.inputs.here_vehicle_weight_kg.toLocaleString()} kg)
          </dd>
          <dt className="opacity-70">Checkpoint spacing</dt>
          <dd>Every {explanation.inputs.checkpoint_interval_mi} mi along each route</dd>
          <dt className="opacity-70">Routing</dt>
          <dd className="leading-snug">{explanation.inputs.routing_source}</dd>
          <dt className="opacity-70">Weather</dt>
          <dd className="leading-snug">{explanation.inputs.weather_source}</dd>
        </dl>
      </div>

      {decisive && (
        <div className="rounded-xl border border-[#0d47a1]/40 bg-[#0d47a1]/15 px-3 py-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide opacity-80">Why Route {explanation.winner_route_id} won</p>
          <p className="mt-1 leading-snug">
            First tie-break on <strong>{decisive.criterion_label}</strong>: Route {decisive.winner_route_id}{' '}
            {decisive.summary} vs Route {decisive.runner_up_route_id} (runner-up).
          </p>
        </div>
      )}

      <div>
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide opacity-75">Route scorecard</p>
        <div className="overflow-x-auto rounded-lg border border-current/10">
          <table className="w-full min-w-[18rem] border-collapse text-left text-[12px] sm:min-w-[420px]">
            <thead>
              <tr className="border-b border-current/10 bg-black/15">
                <th className="px-2 py-1.5 font-semibold">Metric</th>
                {explanation.route_ranking.map((row) => (
                  <th key={row.route_id} className="px-2 py-1.5 font-semibold">
                    {row.route_id}
                    {row.rank === 1 ? ' ★' : ''}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {explanation.ranking_criteria.map((c) => (
                <tr
                  key={c.key}
                  className={
                    decisive?.criterion_key === c.key ? 'bg-[#0d47a1]/10' : 'border-b border-current/5'
                  }
                >
                  <td className="px-2 py-1.5">
                    <span className="font-medium">{c.label}</span>
                    <span className="mt-0.5 block text-[10px] leading-tight opacity-65">{c.description}</span>
                  </td>
                  {explanation.route_ranking.map((row) => {
                    const val =
                      c.key === 'no_travel_mi'
                        ? row.no_travel_mi
                        : c.key === 'severe_mi'
                          ? row.severe_mi
                          : c.key === 'high_mi'
                            ? row.high_mi
                            : c.key === 'average_risk'
                              ? row.average_risk
                              : row.travel_time_seconds
                    const best = explanation.route_ranking.every((other) => {
                      const otherVal =
                        c.key === 'no_travel_mi'
                          ? other.no_travel_mi
                          : c.key === 'severe_mi'
                            ? other.severe_mi
                            : c.key === 'high_mi'
                              ? other.high_mi
                              : c.key === 'average_risk'
                                ? other.average_risk ?? 999
                                : other.travel_time_seconds
                      const cur = val ?? 999
                      return cur <= (otherVal ?? 999)
                    })
                    return (
                      <td
                        key={row.route_id}
                        className={`px-2 py-1.5 tabular-nums ${best ? 'font-semibold' : 'opacity-85'}`}
                      >
                        {formatCriterionValue(c.key, val as number)}
                      </td>
                    )
                  })}
                </tr>
              ))}
              <tr className="border-t border-current/10 bg-black/5">
                <td className="px-2 py-1.5 font-medium">Checkpoints sampled</td>
                {explanation.route_ranking.map((row) => (
                  <td key={row.route_id} className="px-2 py-1.5 tabular-nums">
                    {row.checkpoint_count}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-2 py-1.5 font-medium">HERE distance</td>
                {explanation.route_ranking.map((row) => (
                  <td key={row.route_id} className="px-2 py-1.5 tabular-nums">
                    {row.distance_mi != null ? `${row.distance_mi} mi` : '—'}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide opacity-75">How we calculated</p>
        <ol className="m-0 list-decimal space-y-2 pl-4 opacity-90">
          {explanation.calculations.map((step) => (
            <li key={step.id}>
              <span className="font-medium">{step.title}</span>
              <span className="mt-0.5 block text-[12px] leading-snug opacity-85">{step.detail}</span>
            </li>
          ))}
        </ol>
      </div>

      <div>
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide opacity-75">Risk thresholds</p>
        <div className="grid gap-2 text-[12px] sm:grid-cols-2">
          <div className="rounded-lg border border-current/10 bg-black/10 px-2.5 py-2">
            <p className="font-semibold">Wind (mph)</p>
            <p className="mt-1 opacity-85">
              Mod ≥{explanation.thresholds.wind_mph.moderate} · High ≥{explanation.thresholds.wind_mph.high} ·
              Severe ≥{explanation.thresholds.wind_mph.severe} · No travel ≥
              {explanation.thresholds.wind_mph.no_travel}
            </p>
          </div>
          <div className="rounded-lg border border-current/10 bg-black/10 px-2.5 py-2">
            <p className="font-semibold">Rain (in/hr)</p>
            <p className="mt-1 opacity-85">
              Mod ≥{explanation.thresholds.rain_inhr.moderate} · High ≥{explanation.thresholds.rain_inhr.high} ·
              Severe ≥{explanation.thresholds.rain_inhr.severe}
            </p>
          </div>
          <div className="rounded-lg border border-current/10 bg-black/10 px-2.5 py-2 sm:col-span-2">
            <p className="font-semibold">Load-aware wind</p>
            <ul className="m-0 mt-1 list-disc space-y-0.5 pl-4 opacity-85">
              {explanation.thresholds.load_rules.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
            <p className="mt-1.5 opacity-85">{explanation.thresholds.composite}</p>
          </div>
        </div>
      </div>

      <CheckpointExample route={recommended} />

      {explanation.runner_up_route_id && rowById[explanation.runner_up_route_id] && (
        <p className="text-[11px] opacity-65">
          Rank #2 was Route {explanation.runner_up_route_id} (
          {rowById[explanation.runner_up_route_id].duration_label}).
        </p>
      )}
    </div>
  )
}

export function RouteExplanationDialog({ plan, recommended, triggerClassName }: Props) {
  const explanation = plan.recommendation_explanation
  if (!explanation) return null

  return (
    <GlassDialog>
      <GlassDialogTrigger
        className={triggerClassName ?? 'w-full justify-center'}
        size="sm"
        icon={<Info className="size-3.5" aria-hidden />}
      >
        How we chose this route
      </GlassDialogTrigger>
      <GlassDialogContent className="w-[min(94vw,46rem)] max-w-none" tint={0.75}>
        <GlassDialogTitle>Route selection breakdown</GlassDialogTitle>
        <GlassDialogDescription>
          Data sources, risk math, and side-by-side scores for this plan ({plan.origin.label} →{' '}
          {plan.destination.label}).
        </GlassDialogDescription>
        <ExplanationBody recommended={recommended} explanation={explanation} />
        <GlassDialogClose className="mt-4">Close</GlassDialogClose>
      </GlassDialogContent>
    </GlassDialog>
  )
}