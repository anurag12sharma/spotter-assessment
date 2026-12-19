import { GlassCard, GlassTabs } from '@/components/liquid-glass'
import { RangeSlider } from '@/components/liquid-glass/controls/RangeSlider'
import { Pause, Play } from 'lucide-react'

export type HeatmapLayer = 'composite' | 'wind' | 'rain' | 'snow'

interface Props {
  hour: number
  maxHour: number
  validAtLabel: string | null
  playing: boolean
  layer: HeatmapLayer
  onHourChange: (h: number) => void
  onPlayingChange: (p: boolean) => void
  onLayerChange: (l: HeatmapLayer) => void
}

const layerOptions: { id: HeatmapLayer; label: string }[] = [
  { id: 'composite', label: 'Hazard' },
  { id: 'wind', label: 'Wind' },
  { id: 'rain', label: 'Rain' },
  { id: 'snow', label: 'Snow' },
]

export function HeatmapControls({
  hour,
  maxHour,
  validAtLabel,
  playing,
  layer,
  onHourChange,
  onPlayingChange,
  onLayerChange,
}: Props) {
  return (
    <div
      className="pointer-events-auto absolute z-30"
      style={{
        left: 'var(--spotter-map-inset-left)',
        right: 'var(--spotter-map-inset-right)',
        bottom: 'var(--spotter-edge)',
      }}
    >
      <GlassCard live tint={0.82} className="rounded-2xl px-3 py-2.5 shadow-xl">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold">Timeline</span>
          <span className="rounded-full bg-[#0d47a1] px-2 py-0.5 text-[11px] font-semibold text-white tabular-nums">
            +{hour.toFixed(1)}h
          </span>
          {validAtLabel && (
            <span className="min-w-0 flex-1 truncate text-[11px] opacity-80">{validAtLabel}</span>
          )}
          <button
            type="button"
            className="ml-auto flex size-8 shrink-0 items-center justify-center rounded-full bg-[#0d47a1] text-white shadow-md"
            onClick={() => onPlayingChange(!playing)}
            aria-label={playing ? 'Pause timeline' : 'Play timeline'}
          >
            {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5 ml-0.5" />}
          </button>
        </div>
        <RangeSlider
          label="Hours from departure"
          value={hour}
          onChange={onHourChange}
          min={0}
          max={maxHour}
          step={0.05}
          showValue={false}
          size="sm"
          color="#0d47a1"
          lensScale={0.65}
          motionSmoothing={80}
          className="max-w-none"
        />
        <GlassTabs
          aria-label="Weather layer"
          className="mt-1.5 w-full"
          size="sm"
          value={layer}
          onValueChange={(v) => onLayerChange(v)}
          highlightClassName="bg-[#0d47a1] text-white"
          options={layerOptions.map((o) => ({ value: o.id, label: o.label }))}
        />
      </GlassCard>
    </div>
  )
}
