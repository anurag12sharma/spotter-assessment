import { GlassCard } from '@/components/liquid-glass'
import { Map } from 'lucide-react'

export function MapEmptyHint() {
  return (
    <GlassCard
      live
      tint={0.88}
      className="pointer-events-none absolute top-20 left-1/2 z-[5] max-w-md -translate-x-1/2 rounded-xl px-4 py-2 shadow-lg"
    >
      <p className="flex items-center gap-2 text-sm text-neutral-700">
        <Map className="size-4 shrink-0 text-[#0d47a1]" aria-hidden />
        Plan a trip in the panel — your routes render on this map.
      </p>
    </GlassCard>
  )
}