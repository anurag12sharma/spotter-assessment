import { GlassTabs } from '@/components/liquid-glass'
import { RangeSlider } from '@/components/liquid-glass/controls/RangeSlider'
import { Switch } from '@/components/liquid-glass/controls/Switch'
import { Pause, Play } from 'lucide-react'
import { useEffect, useRef } from 'react'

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
  const onHourRef = useRef(onHourChange)
  const hourRef = useRef(hour)
  const maxRef = useRef(maxHour)
  onHourRef.current = onHourChange
  hourRef.current = hour
  maxRef.current = maxHour

  useEffect(() => {
    if (!playing) return
    const id = window.setInterval(() => {
      const cap = maxRef.current
      const next = hourRef.current >= cap ? 0 : hourRef.current + 1
      onHourRef.current(next)
    }, 450)
    return () => window.clearInterval(id)
  }, [playing, maxHour])

  return (
    <div className="pointer-events-auto absolute right-4 bottom-4 left-4 z-30 lg:right-[calc(360px+2rem)] lg:left-[calc(380px+2rem)]">
      <div className="rounded-2xl bg-white/90 p-4 shadow-xl backdrop-blur-md">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="text-sm font-bold text-neutral-900">Timeline scrubber</span>
          <span className="rounded-full bg-[#0d47a1] px-2 py-0.5 text-xs font-semibold text-white">
            +{hour}h
          </span>
          {validAtLabel && (
            <span className="text-xs text-neutral-600">{validAtLabel}</span>
          )}
          <div className="ml-auto flex items-center gap-2">
            <Switch
              label=""
              checked={playing}
              onChange={onPlayingChange}
              size="sm"
              aria-label={playing ? 'Pause timeline' : 'Play timeline'}
            />
            <button
              type="button"
              className="flex size-9 items-center justify-center rounded-full bg-neutral-900/5 text-neutral-800"
              onClick={() => onPlayingChange(!playing)}
              aria-label={playing ? 'Pause' : 'Play'}
            >
              {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
            </button>
          </div>
        </div>
        <p className="mb-2 text-xs text-neutral-600">
          Fast-forward departure time — truck marker and hazard field update together.
        </p>
        <RangeSlider
          label="Hours from departure"
          value={hour}
          onChange={onHourChange}
          min={0}
          max={maxHour}
          step={1}
          showValue
          color="#0d47a1"
          lensScale={0.7}
        />
        <GlassTabs
          aria-label="Weather layer"
          className="mt-3 w-full"
          size="sm"
          value={layer}
          onValueChange={(v) => onLayerChange(v)}
          highlightClassName="bg-[#0d47a1] text-white"
          options={layerOptions.map((o) => ({ value: o.id, label: o.label }))}
        />
      </div>
    </div>
  )
}