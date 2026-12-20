import { spotterGlassLive } from '@/hooks/useSpotterLiteMode'
import { GlassCard, GlassTabs } from '@/components/liquid-glass'
import { RangeSlider } from '@/components/liquid-glass/controls/RangeSlider'
import { Pause, Play } from 'lucide-react'

export type HeatmapLayer = 'composite' | 'wind' | 'rain' | 'snow'

interface Props {
  liteMode?: boolean
  hour: number
  maxHour: number
  driveHours: number
  validAtLabel: string | null
  playing: boolean
  layer: HeatmapLayer
  onHourChange: (h: number) => void
  onPlayingChange: (p: boolean) => void
  onLayerChange: (l: HeatmapLayer) => void
}

function formatSpan(hours: number): string {
  const totalMin = Math.max(0, Math.round(hours * 60))
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  if (h <= 0) return `${m}m`
  if (m === 0) return `${h}h`
  return `${h}h ${m}m`
}

const layerOptions: { id: HeatmapLayer; label: string; hint: string }[] = [
  { id: 'composite', label: 'Hazard', hint: 'Combined wind, rain, and snow' },
  { id: 'wind', label: 'Wind', hint: 'Wind only' },
  { id: 'rain', label: 'Rain', hint: 'Rain only' },
  { id: 'snow', label: 'Snow', hint: 'Snow only' },
]

export function HeatmapControls({
  liteMode = false,
  hour,
  maxHour,
  driveHours,
  validAtLabel,
  playing,
  layer,
  onHourChange,
  onPlayingChange,
  onLayerChange,
}: Props) {
  const span = Math.max(maxHour, 0.01)
  const drivePct = Math.min(100, Math.max(0, (driveHours / span) * 100))
  const nowPct = Math.min(100, Math.max(0, (hour / span) * 100))
  const laterHours = Math.max(0, maxHour - driveHours)
  const afterArrival = driveHours > 0 && hour > driveHours + 1 / 60

  return (
    <div
      className="pointer-events-auto absolute z-30 max-lg:bottom-[calc(var(--spotter-mobile-sheet-h,4rem)+var(--spotter-edge))] lg:bottom-[var(--spotter-edge)]"
      style={{
        left: 'var(--spotter-map-inset-left)',
        right: 'var(--spotter-map-inset-right)',
      }}
    >
      <GlassCard live={spotterGlassLive(liteMode)} blur={4} tint={0.82} className="rounded-2xl px-3 py-2.5 shadow-xl">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-xs font-bold">Timeline</span>
          <span className="rounded-full bg-[#0d47a1] px-2 py-0.5 text-[11px] font-semibold text-white tabular-nums">
            +{hour.toFixed(1)}h
          </span>
          {afterArrival && (
            <span className="rounded-full border border-current/20 px-2 py-0.5 text-[10px] font-semibold">
              After arrival
            </span>
          )}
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
        {driveHours > 0 && (
          <div className="mt-2">
            <div className="mb-1 flex items-center justify-between gap-3 text-[10px] font-semibold">
              <span>On the road · {formatSpan(driveHours)}</span>
              {laterHours > 0.05 && (
                <span className={afterArrival ? '' : 'opacity-60'}>Later forecast · {formatSpan(laterHours)}</span>
              )}
            </div>
            <div
              className="relative h-1.5 rounded-full bg-white/15"
              role="img"
              aria-label={`On the road for ${formatSpan(driveHours)}. Later forecast ${formatSpan(laterHours)}.`}
            >
              <div className="absolute inset-y-0 left-0 rounded-full bg-[#42a5f5]" style={{ width: `${drivePct}%` }} />
              <div
                className="absolute top-1/2 h-3.5 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white"
                style={{ left: `${nowPct}%` }}
              />
            </div>
          </div>
        )}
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
          lensScale={liteMode ? 0 : 0.65}
          motionSmoothing={liteMode ? 0 : 80}
          className="max-w-none"
        />
        <div className="mt-1.5">
          <p className="mb-1 text-center text-[11px] font-semibold">Colors on the map</p>
          <GlassTabs
            aria-label="Which weather colors the map"
            className="w-full [&_button]:min-w-0 [&_button]:flex-1"
            size="sm"
            value={layer}
            onValueChange={(v) => onLayerChange(v)}
            highlightClassName="bg-[#0d47a1] text-white"
            options={layerOptions.map((o) => ({ value: o.id, label: o.label, 'aria-label': o.hint }))}
          />
        </div>
      </GlassCard>
    </div>
  )
}
