import { MobileHudSheet } from '@/components/MobileHudSheet'
import { GlassBadge, GlassCard } from '@/components/liquid-glass'
import { TruckMarker } from '@/components/TruckMarker'
import { spotterGlassLive, useSpotterLiteMode } from '@/hooks/useSpotterLiteMode'
import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'

interface Props {
  map: ReactNode
  planPanel: ReactNode
  mobilePlanPanel?: ReactNode
  routesPanel: ReactNode | null
  hasRoutes?: boolean
  planJustSucceeded?: number
  topSummary?: ReactNode
  onShowTour?: () => void
}

function useIsLg() {
  const [isLg, setIsLg] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches,
  )
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)')
    const apply = () => setIsLg(mq.matches)
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])
  return isLg
}

export function AppShell({
  map,
  planPanel,
  mobilePlanPanel,
  routesPanel,
  hasRoutes = false,
  planJustSucceeded,
  topSummary,
  onShowTour,
}: Props) {
  const shellRef = useRef<HTMLDivElement>(null)
  const isLg = useIsLg()
  const liteMode = useSpotterLiteMode()
  const showRoutes = hasRoutes || routesPanel != null
  const glassLive = spotterGlassLive(liteMode, isLg)

  return (
    <div
      ref={shellRef}
      className="spotter-shell relative h-[100dvh] w-full overflow-hidden bg-[#0a1628]"
      data-routes-open={routesPanel ? 'true' : 'false'}
      data-lite={liteMode ? 'true' : undefined}
    >
      <div className="absolute inset-0 z-0">{map}</div>

      <header className="pointer-events-none absolute top-0 right-0 left-0 z-10 flex justify-center px-3 pt-[max(0.75rem,env(safe-area-inset-top,0px))] sm:px-4">
        <GlassCard
          live={glassLive}
          blur={4}
          tint={0.82}
          className="pointer-events-auto flex w-full max-w-2xl items-center gap-2.5 rounded-2xl px-3 py-2 shadow-lg"
        >
          <TruckMarker size="sm" heading={90} />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-sm font-bold sm:text-base">
              <span className="sm:hidden">Spotter Routing</span>
              <span className="hidden sm:inline">Spotter Weather Routing</span>
            </h1>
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
        <div className="pointer-events-none absolute top-1/2 right-4 z-20 hidden -translate-y-1/2 lg:block">
          <GlassCard
            live
            tint={0.82}
            blur={4}
            className="pointer-events-auto w-[var(--spotter-routes-w)] rounded-2xl p-3 shadow-xl"
          >
            <div className="relative z-10 max-h-[var(--spotter-routes-max-h)] overflow-x-hidden overflow-y-auto overscroll-contain">
              {routesPanel}
            </div>
          </GlassCard>
        </div>
      )}

      <MobileHudSheet
        shellRef={shellRef}
        planPanel={mobilePlanPanel ?? planPanel}
        routesPanel={routesPanel}
        hasRoutes={showRoutes}
        planJustSucceeded={planJustSucceeded}
      />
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