import { GlassDialog, GlassDialogContent, GlassDialogTitle } from '@/components/liquid-glass/glass-dialog'
import { TruckGlyph } from '@/components/TruckMarker'
import { riskColors } from '@/theme'
import { useEffect, useState } from 'react'

const ROAD = 'M24 96 C 110 96, 190 70, 296 78'
const STOPS = [
  { x: 101, y: 91 },
  { x: 166, y: 82 },
  { x: 235, y: 77 },
]

const STAGES = [
  { after: 0, label: 'Truck routes', detail: 'Asking HERE for up to three truck-legal paths.' },
  { after: 7, label: 'Checkpoints', detail: 'Spacing weather stops along each path.' },
  { after: 16, label: 'ETA weather', detail: 'Reading the hour that starts when the truck arrives.' },
  { after: 30, label: 'Rank', detail: 'Comparing wind, rain, snow, and the load.' },
]

const PANE = {
  tintColor: '#121a27',
  dark: { tintColor: '#121a27', borderColor: '#ffffff', borderAlpha: 0.4 },
}

function clock(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  if (minutes <= 0) return `${rest}s`
  return `${minutes}:${String(rest).padStart(2, '0')}`
}

function stageIndex(elapsed: number) {
  let index = 0
  for (let i = 0; i < STAGES.length; i++) {
    if (elapsed >= STAGES[i].after) index = i
  }
  return index
}

export function PlanningDialog({ open }: { open: boolean }) {
  const [elapsed, setElapsed] = useState(0)
  const [run, setRun] = useState(0)

  useEffect(() => {
    if (!open) return
    const started = Date.now()
    setElapsed(0)
    setRun((value) => value + 1)
    const id = window.setInterval(() => {
      const next = Math.floor((Date.now() - started) / 1000)
      setElapsed((prev) => (prev === next ? prev : next))
    }, 1000)
    return () => window.clearInterval(id)
  }, [open])

  const active = stageIndex(elapsed)

  return (
    <GlassDialog open={open} onOpenChange={() => {}} modal>
      <GlassDialogContent dim={0.5} tint={0.86} blur={8} optics={PANE} className="w-[min(32rem,calc(100%-2rem))]! text-left">
        <div className="flex items-baseline justify-between gap-3">
          <GlassDialogTitle>Planning your trip</GlassDialogTitle>
          <span className="text-xs font-semibold tabular-nums opacity-60">{clock(elapsed)}</span>
        </div>

        <div key={run} className="overflow-hidden rounded-2xl bg-[#0a1628] px-2 py-1">
          <svg viewBox="0 0 320 150" className="h-24 w-full" aria-hidden>
            <path d="M24 96 C 70 36, 180 18, 296 78" pathLength={1} fill="none" stroke="#7eb6ff" strokeWidth={2.5} strokeLinecap="round" className="tour-draw" opacity={0.7} />
            <path d={ROAD} pathLength={1} fill="none" stroke={riskColors.low} strokeWidth={4} strokeLinecap="round" className="tour-draw tour-d2" />
            <path d="M24 96 C 90 140, 190 150, 296 78" pathLength={1} fill="none" stroke={riskColors.high} strokeWidth={2.5} strokeLinecap="round" className="tour-draw tour-d3" opacity={0.85} />
            <circle cx="24" cy="96" r="4" fill="#fff" />
            <circle cx="296" cy="78" r="4" fill="#fff" />
            {active >= 1 &&
              STOPS.map((stop) => (
                <circle key={`${stop.x}-${stop.y}`} cx={stop.x} cy={stop.y} r="4.5" fill="#0d47a1" stroke="#fff" strokeWidth="1.5" />
              ))}
            <g className="tour-drive">
              <animateMotion dur="5.6s" repeatCount="indefinite" path={ROAD} calcMode="linear" />
              <circle r="11" fill="#0d47a1" stroke="#fff" strokeWidth="1.5" />
              <TruckGlyph size={16} />
            </g>
            <g className="tour-truck-still" transform="translate(166 82)">
              <circle r="11" fill="#0d47a1" stroke="#fff" strokeWidth="1.5" />
              <TruckGlyph size={16} />
            </g>
          </svg>
        </div>

        <div className="grid grid-cols-[8.75rem_minmax(0,1fr)] items-stretch gap-3">
          <ol className="m-0 list-none p-0">
            {STAGES.map((item, index) => {
              const state = index < active ? 'done' : index === active ? 'now' : 'wait'
              return (
                <li key={item.label} className="flex gap-2.5">
                  <span className="flex w-3.5 flex-col items-center">
                    <span
                      className={`mt-1 size-2.5 shrink-0 rounded-full ${
                        state === 'now' ? 'plan-live bg-[#93c5fd]' : state === 'done' ? 'bg-white/80' : 'bg-white/25'
                      }`}
                    />
                    {index < STAGES.length - 1 && (
                      <span className={`my-1 w-px flex-1 ${index < active ? 'bg-white/50' : 'bg-white/15'}`} />
                    )}
                  </span>
                  <p className={`pb-3 text-sm leading-5 ${state === 'wait' ? 'opacity-40' : 'font-semibold'}`}>{item.label}</p>
                </li>
              )
            })}
          </ol>
          <div key={active} className="tour-rise flex flex-col justify-center rounded-xl bg-white/10 px-3 py-2.5" aria-live="polite">
            <StageNote index={active} />
          </div>
        </div>
      </GlassDialogContent>
    </GlassDialog>
  )
}

function StageNote({ index }: { index: number }) {
  if (index === 0) {
    const paths = [
      ['A', '#7eb6ff'],
      ['B', riskColors.low],
      ['C', riskColors.high],
    ] as const
    return (
      <>
        <p className="text-[11px] font-semibold tracking-wide uppercase opacity-60">HERE Routing</p>
        <p className="mt-1 text-[13px] leading-snug">{STAGES[0].detail}</p>
        <p className="mt-1.5 text-[12px] leading-snug opacity-75">Weight sent is the load plus a 35,000 lb empty truck.</p>
        <div className="mt-2 flex gap-1.5">
          {paths.map(([id, color]) => (
            <span key={id} className="inline-flex items-center gap-1 rounded-full bg-black/25 px-2 py-0.5 text-[11px] font-semibold">
              <span className="h-1 w-3 rounded-full" style={{ backgroundColor: color }} />
              {id}
            </span>
          ))}
        </div>
      </>
    )
  }

  if (index === 1) {
    return (
      <>
        <p className="text-[11px] font-semibold tracking-wide uppercase opacity-60">Along the path</p>
        <p className="mt-1 text-[13px] leading-snug">{STAGES[1].detail}</p>
        <p className="mt-1.5 text-[12px] leading-snug opacity-75">
          Each stop owns half the gap to its neighbors, so the risk miles add up to the route.
        </p>
      </>
    )
  }

  if (index === 2) {
    return (
      <>
        <p className="text-[11px] font-semibold tracking-wide uppercase opacity-60">Open-Meteo</p>
        <p className="mt-1 text-[13px] leading-snug">{STAGES[2].detail}</p>
        <p className="mt-1.5 text-[12px] leading-snug opacity-75">
          That is the first hour starting at or after arrival. Past 48 hours, the risk stays unknown.
        </p>
      </>
    )
  }

  const order = ['No Travel miles', 'Severe miles', 'High miles', 'Weighted risk', 'Shortest time']
  return (
    <>
      <p className="text-[11px] font-semibold tracking-wide uppercase opacity-60">Tie-break order</p>
      <ol className="mt-1.5 space-y-0.5">
        {order.map((rule, i) => (
          <li key={rule} className="flex items-center gap-1.5 text-[12px] leading-5">
            <span className="w-3 font-semibold text-[#93c5fd]">{i + 1}</span>
            {rule}
          </li>
        ))}
      </ol>
    </>
  )
}
