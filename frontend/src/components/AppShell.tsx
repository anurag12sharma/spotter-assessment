import { GlassBadge, GlassCard } from '@/components/liquid-glass'
import { TruckMarker } from '@/components/TruckMarker'
import type { ReactNode } from 'react'

interface Props {
  map: ReactNode
  planPanel: ReactNode
  routesPanel: ReactNode | null
  topSummary?: ReactNode
  mobileMenu?: ReactNode
  onShowTour?: () => void
}

export function AppShell({ map, planPanel, routesPanel, topSummary, mobileMenu, onShowTour }: Props) {
  return (
    <div
      className="spotter-shell relative h-full w-full overflow-hidden bg-[#0a1628]"
      data-routes-open={routesPanel ? 'true' : 'false'}
    >
      <div className="absolute inset-0 z-0">{map}</div>

      <header className="pointer-events-none absolute top-0 right-0 left-0 z-10 flex justify-center px-3 pt-3 sm:px-4">
        <GlassCard
          live
          tint={0.82}
          className="pointer-events-auto flex w-full max-w-2xl items-center gap-2.5 rounded-2xl px-3 py-2 shadow-lg"
        >
          <TruckMarker size="sm" heading={90} />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-sm font-bold sm:text-base">Spotter Weather Routing</h1>
          </div>
          {onShowTour && (
            <button
              type="button"
              onClick={onShowTour}
              className="shrink-0 rounded-full px-2 py-1 text-[11px] font-semibold hover:bg-black/5"
            >
              How it works
            </button>
          )}
          {topSummary}
        </GlassCard>
      </header>

      <div className="pointer-events-none absolute top-1/2 left-10 z-20 hidden -translate-y-1/2 lg:block">
        <GlassCard
          live
          tint={0.82}
          blur={4}
          className="pointer-events-auto w-[var(--spotter-plan-w)] rounded-2xl p-3 shadow-xl"
        >
          <div className="relative z-10 max-h-[min(78vh,calc(100vh-6rem))] overflow-x-hidden overflow-y-auto overscroll-contain px-0.5">
            {planPanel}
          </div>
        </GlassCard>
      </div>

      {routesPanel && (
        <div className="pointer-events-none absolute top-[calc(var(--spotter-header-inset)+0.5rem)] right-3 bottom-[calc(var(--spotter-routes-bottom)+0.25rem)] z-20 hidden max-h-none lg:block">
          <GlassCard
            live
            tint={0.82}
            blur={4}
            className="pointer-events-auto flex h-full max-h-full w-[var(--spotter-routes-w)] flex-col rounded-2xl p-3 shadow-xl"
          >
            <div className="relative z-10 min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain">
              {routesPanel}
            </div>
          </GlassCard>
        </div>
      )}

      <div className="pointer-events-none absolute top-16 right-3 left-3 z-20 flex max-h-[calc(100vh-5.5rem)] flex-col gap-2 overflow-y-auto lg:hidden">
        {mobileMenu}
      </div>
    </div>
  )
}

export function HudChip({ label }: { label: string }) {
  return (
    <span title={label} className="hidden min-w-0 sm:inline">
      <GlassBadge className="h-7 w-auto min-w-[2.5rem] max-w-[min(8rem,34vw)] shrink-0 px-3">
        {label}
      </GlassBadge>
    </span>
  )
}