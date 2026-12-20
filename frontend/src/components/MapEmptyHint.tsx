import { GlassCard } from '@/components/liquid-glass'
import { Map } from 'lucide-react'

export function MapEmptyHint() {
  return (
    <GlassCard
      blur={4}
      tint={0.82}
      className="pointer-events-none absolute top-[calc(var(--spotter-header-inset)+1rem)] left-1/2 z-[5] max-w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 rounded-xl px-3 py-2 shadow-lg max-lg:top-[calc(var(--spotter-header-inset)+20vh)]"
    >
      <p className="flex items-center gap-2 text-sm">
        <Map className="size-4 shrink-0" aria-hidden />
        Plan a trip in the panel | Your routes render on this map.
      </p>
    </GlassCard>
  )
}