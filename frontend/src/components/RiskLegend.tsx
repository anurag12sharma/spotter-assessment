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
  liteMode?: boolean
}

export function RiskLegend({ layer, liteMode = false }: Props) {
  return (
    <GlassCard
      live={!liteMode}
      blur={4}
      tint={0.82}
      className="pointer-events-none absolute z-20 rounded-xl px-2.5 py-1.5 shadow-md"
      style={{
        top: 'calc(var(--spotter-header-inset) + 0.35rem)',
        left: 'var(--spotter-map-inset-left)',
      }}
    >
      <p className="mb-1 text-[11px] font-bold">{labels[layer]}</p>
      <div className="flex items-center gap-1">
        {stops.map((c) => (
          <span key={c} className="h-2 w-6 rounded-sm" style={{ backgroundColor: c }} />
        ))}
        <span className="ml-1 text-[10px] opacity-70">low → high</span>
      </div>
      <p className="mt-1 text-[10px] leading-snug opacity-70">Dots follow the route you are viewing.</p>
    </GlassCard>
  )
}