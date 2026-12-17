import { GlassCard } from '@/components/liquid-glass'
import type { HeatmapLayer } from './HeatmapControls'

const labels: Record<HeatmapLayer, string> = {
  composite: 'Hazard index',
  wind: 'Wind (normalized)',
  rain: 'Rain intensity',
  snow: 'Snow intensity',
}

const stops = ['#2e7d32', '#f9a825', '#ef6c00', '#c62828']

interface Props {
  layer: HeatmapLayer
}

export function RiskLegend({ layer }: Props) {
  return (
    <GlassCard
      live
      tint={0.9}
      className="pointer-events-none absolute top-24 left-4 z-20 rounded-xl px-3 py-2 shadow-md lg:left-[calc(380px+1.25rem)]"
    >
      <p className="mb-1 text-xs font-bold text-neutral-800">{labels[layer]}</p>
      <div className="flex items-center gap-1">
        {stops.map((c) => (
          <span key={c} className="h-2 w-7 rounded-sm" style={{ backgroundColor: c }} />
        ))}
        <span className="ml-1 text-[10px] text-neutral-600">low → high</span>
      </div>
    </GlassCard>
  )
}