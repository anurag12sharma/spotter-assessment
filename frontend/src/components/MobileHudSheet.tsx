import { GlassCard, GlassTabs } from '@/components/liquid-glass'
import { ChevronDown, ChevronUp } from 'lucide-react'
import type { ReactNode } from 'react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'

type Tab = 'plan' | 'routes'

interface Props {
  planPanel: ReactNode
  routesPanel: ReactNode | null
  hasRoutes: boolean
  /** Incremented each time a new trip is planned successfully (opens Routes tab). */
  planJustSucceeded?: number
  shellRef?: React.RefObject<HTMLElement | null>
}

function syncSheetHeight(el: HTMLElement | null, shell: HTMLElement | null) {
  if (!shell) return
  const h = el?.getBoundingClientRect().height ?? 0
  shell.style.setProperty('--spotter-mobile-sheet-h', `${Math.round(h)}px`)
}

export function MobileHudSheet({
  planPanel,
  routesPanel,
  hasRoutes,
  planJustSucceeded,
  shellRef,
}: Props) {
  const [expanded, setExpanded] = useState(false)
  const [tab, setTab] = useState<Tab>('plan')
  const sheetRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (planJustSucceeded && planJustSucceeded > 0 && hasRoutes) {
      setExpanded(true)
      setTab('routes')
    }
  }, [planJustSucceeded, hasRoutes])

  useLayoutEffect(() => {
    const shell = shellRef?.current ?? sheetRef.current?.closest('.spotter-shell')
    if (!(shell instanceof HTMLElement)) return

    const el = sheetRef.current
    const update = () => syncSheetHeight(el, shell)

    update()
    const ro = new ResizeObserver(update)
    if (el) ro.observe(el)
    window.addEventListener('resize', update)
    window.addEventListener('orientationchange', update)

    return () => {
      ro.disconnect()
      window.removeEventListener('resize', update)
      window.removeEventListener('orientationchange', update)
    }
  }, [shellRef, expanded, tab, hasRoutes])

  const peekLabel =
    tab === 'routes' && hasRoutes ? 'Your routes' : expanded ? 'Plan trip' : 'Plan a trip'

  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-20 max-lg:bottom-0 lg:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div
        ref={sheetRef}
        className="pointer-events-auto mx-3 mb-3 max-lg:mx-[max(0.75rem,env(safe-area-inset-left))] max-lg:mr-[max(0.75rem,env(safe-area-inset-right))]"
      >
        {!expanded ? (
          <button
            type="button"
            onClick={() => {
              setExpanded(true)
              setTab('plan')
            }}
            className="w-full text-left"
            aria-expanded={false}
            aria-label="Expand plan trip panel"
          >
            <GlassCard blur={4} tint={0.82} className="rounded-2xl px-3 py-2.5 shadow-xl">
              <span className="mx-auto mb-2 block h-1 w-10 rounded-full bg-white/35" aria-hidden />
              <span className="flex items-center gap-2">
                <span className="min-w-0 flex-1 text-sm font-bold">{peekLabel}</span>
                <ChevronUp className="size-4 shrink-0 opacity-80" aria-hidden />
              </span>
            </GlassCard>
          </button>
        ) : (
          <GlassCard live tint={0.82} blur={4} className="flex max-h-[min(85dvh,calc(100dvh-env(safe-area-inset-bottom,0px)-4rem))] flex-col overflow-hidden rounded-2xl shadow-xl">
            <div className="relative z-10 flex shrink-0 items-center gap-2 border-b border-current/10 px-2 py-2">
              <span className="mx-auto h-1 w-10 shrink-0 rounded-full bg-white/35" aria-hidden />
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="absolute top-2 right-2 flex size-8 items-center justify-center rounded-full hover:bg-black/10"
                aria-label="Minimize panel"
              >
                <ChevronDown className="size-4" aria-hidden />
              </button>
            </div>
            {hasRoutes ? (
              <div className="relative z-10 shrink-0 px-3 pt-1 pb-2">
                <GlassTabs
                  aria-label="Plan trip or view routes"
                  className="w-full"
                  size="sm"
                  value={tab}
                  onValueChange={(v) => setTab(v as Tab)}
                  highlightClassName="bg-[#0d47a1] text-white"
                  options={[
                    { value: 'plan', label: 'Plan' },
                    { value: 'routes', label: 'Routes' },
                  ]}
                />
              </div>
            ) : (
              <p className="relative z-10 px-3 pt-0 pb-2 text-sm font-bold">Plan trip</p>
            )}
            <div className="relative z-10 min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-3 pb-3">
              {tab === 'plan' || !hasRoutes ? planPanel : routesPanel}
            </div>
          </GlassCard>
        )}
      </div>
    </div>
  )
}