import { GlassBadge, GlassCard } from '@/components/liquid-glass'
import { Truck } from 'lucide-react'
import type { ReactNode } from 'react'

interface Props {
  map: ReactNode
  planPanel: ReactNode
  routesPanel: ReactNode | null
  topSummary?: ReactNode
  mobileMenu?: ReactNode
}

export function AppShell({ map, planPanel, routesPanel, topSummary, mobileMenu }: Props) {
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0a1628]">
      <div className="absolute inset-0 z-0">{map}</div>

      <header className="pointer-events-none absolute top-0 right-0 left-0 z-10 flex justify-center p-3 sm:p-4">
        <GlassCard live tint={0.88} className="pointer-events-auto flex w-full max-w-3xl items-center gap-3 rounded-2xl px-4 py-2.5 shadow-lg">
          <div className="flex size-10 items-center justify-center rounded-full bg-[#0d47a1] text-white">
            <Truck className="size-5" aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-bold text-neutral-900 sm:text-lg">
              Spotter Weather Routing
            </h1>
            <p className="text-xs text-neutral-600 sm:text-sm">Truck · Weather · Safety</p>
          </div>
          {topSummary}
        </GlassCard>
      </header>

      <aside className="pointer-events-none absolute top-[5.5rem] bottom-4 left-3 z-20 hidden w-[min(380px,calc(100%-1.5rem))] lg:block">
        <GlassCard
          live
          tint={0.9}
          blur={4}
          className="pointer-events-auto h-full max-h-[calc(100vh-6.5rem)] overflow-y-auto rounded-2xl p-4 shadow-xl"
        >
          {planPanel}
        </GlassCard>
      </aside>

      {routesPanel && (
        <aside className="pointer-events-none absolute top-[5.5rem] right-3 bottom-4 z-20 hidden w-[min(360px,calc(100%-1.5rem))] lg:block">
          <GlassCard
            live
            tint={0.9}
            blur={4}
            className="pointer-events-auto flex h-full max-h-[calc(100vh-6.5rem)] flex-col overflow-hidden rounded-2xl p-4 shadow-xl"
          >
            {routesPanel}
          </GlassCard>
        </aside>
      )}

      <div className="pointer-events-none absolute top-[5.5rem] right-3 left-3 z-20 flex flex-col gap-3 lg:hidden">
        {mobileMenu}
      </div>
    </div>
  )
}

export function HudChip({ label }: { label: string }) {
  return <GlassBadge className="hidden shrink-0 sm:inline">{label}</GlassBadge>
}