import { GlassButton, GlassCard } from '@/components/liquid-glass'
import { TruckGlyph } from '@/components/TruckMarker'
import { useSpotterLiteMode } from '@/hooks/useSpotterLiteMode'
import { riskColors } from '@/theme'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

export const TOUR_STORAGE_KEY = 'spotter.demoTour.v1'

export function hasSeenTour(): boolean {
  try {
    return localStorage.getItem(TOUR_STORAGE_KEY) != null
  } catch {
    return true
  }
}

export function markTourSeen(): void {
  try {
    localStorage.setItem(TOUR_STORAGE_KEY, '1')
  } catch {
    /* Storage can be blocked; the tour simply will not persist. */
  }
}

const STEPS: { title: string; body: string; scene: () => ReactNode }[] = [
  {
    title: 'Weather the truck will meet',
    body: 'Spotter compares up to three truck routes by the forecast at each stop along the way, not the weather outside right now.',
    scene: WelcomeScene,
  },
  {
    title: 'You set the trip',
    body: 'A place, a departure, a load, and how often to sample the road. Those four choices drive everything that follows.',
    scene: TripScene,
  },
  {
    title: 'Three truck routes',
    body: 'HERE Routing returns up to three truck-legal paths between those places.',
    scene: RoutesScene,
  },
  {
    title: 'Weather at the ETA',
    body: 'Each checkpoint asks for the forecast when the truck arrives there, then takes the first hour that starts at or after that time.',
    scene: EtaScene,
  },
  {
    title: 'Risk, then rank',
    body: 'Wind, rain, and snow each get a tier. The checkpoint keeps the worst one. Routes are then ordered from the safest miles to the shortest time.',
    scene: RankScene,
  },
  {
    title: 'Where you see it',
    body: 'Plan on the left, the recommendation on the right, and a 0–48 hour corridor timeline on the map. On a narrow screen the form and routes sit over the map.',
    scene: LayoutScene,
  },
]

interface Props {
  open: boolean
  onDismiss: () => void
}

export function DemoTour({ open, onDismiss }: Props) {
  const liteMode = useSpotterLiteMode()
  const [step, setStep] = useState(0)
  const dialogRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const current = STEPS[step]

  useEffect(() => {
    if (open) setStep(0)
  }, [open])

  useEffect(() => {
    if (!open) return
    const node = dialogRef.current
    if (!node) return
    node.focus()

    const focusables = () =>
      Array.from(
        node.querySelectorAll<HTMLElement>('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'),
      )

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onDismiss()
        return
      }
      if (event.key !== 'Tab') return
      const items = focusables()
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (event.shiftKey && (active === first || active === node)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && active === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, step, onDismiss])

  if (!open || !current) return null

  const last = step === STEPS.length - 1
  const Scene = current.scene

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-6">
      <div className="absolute inset-0 bg-[#0a1628]/55" aria-hidden />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="tour-card relative z-10 w-full max-w-xl rounded-3xl bg-[#0a1628] outline-none"
      >
        <GlassCard
          live={!liteMode}
          tint={0.82}
          blur={4}
          className="flex max-h-[min(680px,calc(100dvh-1.5rem))] flex-col rounded-3xl p-4 shadow-2xl sm:p-5"
        >
          <div className="relative z-10 flex items-center justify-between gap-3">
            <p className="text-[11px] font-semibold tracking-[0.14em] uppercase opacity-60">
              {step + 1} of {STEPS.length}
            </p>
            <button
              type="button"
              onClick={onDismiss}
              className="rounded-full px-2.5 py-1 text-xs font-semibold opacity-70 transition-opacity hover:bg-white/10 hover:opacity-100"
            >
              Skip
            </button>
          </div>

          <div key={step} className="relative z-10 mt-2 min-h-0 flex-1 overflow-y-auto pr-0.5">
            <h2 id={titleId} className="tour-rise text-xl font-bold tracking-tight sm:text-2xl">
              {current.title}
            </h2>
            <p className="tour-rise tour-d1 mt-1.5 text-sm leading-relaxed opacity-80">{current.body}</p>
            <div className="mt-4">
              <Scene />
            </div>
          </div>

          <div className="relative z-10 mt-4 flex items-center justify-between gap-3">
            {step > 0 ? (
              <button
                type="button"
                onClick={() => setStep((value) => value - 1)}
                className="rounded-full px-3 py-1.5 text-sm font-semibold opacity-70 hover:bg-white/10 hover:opacity-100"
              >
                Back
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-1.5" aria-hidden>
              {STEPS.map((item, index) => (
                <span
                  key={item.title}
                  className={`h-1.5 rounded-full transition-[width,background-color] duration-300 ${
                    index === step ? 'w-5 bg-[#0d47a1]' : 'w-1.5 bg-current/25'
                  }`}
                />
              ))}
            </div>
            <GlassButton
              material="tinted"
              size="sm"
              pull={false}
              className="bg-[#0d47a1] text-white"
              onClick={() => {
                if (last) onDismiss()
                else setStep((value) => value + 1)
              }}
            >
              {step === 0 ? 'Start tour' : last ? 'Start planning' : 'Next'}
            </GlassButton>
          </div>
        </GlassCard>
      </div>
    </div>
  )
}

function WelcomeScene() {
  const stages = [
    ['Plan', 'Origin, time, and load'],
    ['Routes', 'Up to three truck paths'],
    ['ETA weather', 'Forecast at arrival'],
    ['Rank', 'Safest miles, then time'],
  ]
  return (
    <ol className="grid list-none gap-2 p-0 sm:grid-cols-4">
      {stages.map(([title, detail], index) => (
        <li
          key={title}
          className={`tour-rise tour-d${index + 2} rounded-xl border border-current/10 bg-white/10 px-2.5 py-2.5`}
        >
          <span className="text-[10px] font-bold tracking-wide text-[#0d47a1]">0{index + 1}</span>
          <p className="mt-0.5 text-sm font-semibold">{title}</p>
          <p className="text-xs leading-snug opacity-70">{detail}</p>
        </li>
      ))}
    </ol>
  )
}

function TripScene() {
  const fields: [string, string][] = [
    ['Origin', 'Chicago, IL'],
    ['Destination', 'Indianapolis, IN'],
    ['Departure', 'Today, 2:00 PM'],
    ['Load', '32,000 lb'],
    ['Checkpoints', 'Every 25 miles'],
  ]
  return (
    <div className="space-y-2">
      <ul className="m-0 list-none space-y-1.5 p-0">
        {fields.map(([label, value], index) => (
          <li
            key={label}
            className={`tour-rise tour-d${index + 2} flex items-center justify-between gap-3 rounded-xl border border-current/10 bg-white/10 px-3 py-2`}
          >
            <span className="text-xs font-semibold tracking-wide uppercase opacity-60">{label}</span>
            <span className="text-sm font-semibold">{value}</span>
          </li>
        ))}
      </ul>
      <p className="tour-rise tour-d7 text-xs leading-relaxed opacity-70">
        HERE is sent 67,000 lb: the 32,000 lb load plus a 35,000 lb empty truck.
      </p>
    </div>
  )
}

function RouteSvg() {
  const paths = [
    { id: 'a', d: 'M24 96 C 70 36, 180 18, 296 78', color: '#0d47a1', delay: 'tour-d2' },
    { id: 'b', d: 'M24 96 C 110 96, 190 70, 296 78', color: riskColors.low, delay: 'tour-d3' },
    { id: 'c', d: 'M24 96 C 90 140, 190 150, 296 78', color: riskColors.high, delay: 'tour-d4' },
  ]
  return (
    <svg viewBox="0 0 320 150" className="h-36 w-full" role="img" aria-label="Three routes from Chicago to Indianapolis">
      {paths.map((path) => (
        <path
          key={path.id}
          d={path.d}
          pathLength={1}
          fill="none"
          stroke={path.color}
          strokeWidth={3}
          strokeLinecap="round"
          className={`tour-draw ${path.delay}`}
        />
      ))}
      <circle cx="24" cy="96" r="5" fill="#0a1628" />
      <circle cx="296" cy="78" r="5" fill="#0a1628" />
    </svg>
  )
}

function RoutesScene() {
  const routes = [
    ['A', '#0d47a1', 'Northern'],
    ['B', riskColors.low, 'Middle'],
    ['C', riskColors.high, 'Southern'],
  ]
  return (
    <div>
      <div className="rounded-xl border border-current/10 bg-[#0a1628]/90 px-2 py-1">
        <RouteSvg />
      </div>
      <ul className="mt-2 grid list-none grid-cols-3 gap-2 p-0">
        {routes.map(([id, color, label], index) => (
          <li key={id} className={`tour-rise tour-d${index + 5} rounded-lg bg-white/10 px-2 py-1.5 text-center`}>
            <span className="mx-auto mb-1 block h-1 w-8 rounded-full" style={{ backgroundColor: color }} />
            <p className="text-xs font-semibold">Route {id}</p>
            <p className="text-[10px] opacity-60">{label}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}

function EtaScene() {
  const road = 'M24 96 C 110 96, 190 70, 296 78'
  const stops = [
    { label: 'Mile 25 · ETA 3:05 PM · hour 4:00 PM', x: 101, y: 91, delay: '0s' },
    { label: 'Mile 50 · ETA 4:10 PM · hour 5:00 PM', x: 166, y: 82, delay: '2s' },
    { label: 'Mile 75 · ETA 5:20 PM · hour 6:00 PM', x: 235, y: 77, delay: '4s' },
  ]
  return (
    <div className="space-y-2">
      <div className="rounded-xl border border-current/10 bg-[#0a1628]/90 px-2 py-1">
        <svg viewBox="0 0 320 150" className="h-36 w-full" aria-hidden>
          <path
            d={road}
            pathLength={1}
            fill="none"
            stroke="#90caf9"
            strokeWidth={4}
            strokeLinecap="round"
            className="tour-draw tour-d1"
          />
          <circle cx="24" cy="96" r="4" fill="#fff" />
          <circle cx="296" cy="78" r="4" fill="#fff" />
          {stops.map((stop) => (
            <circle
              key={stop.label}
              className="tour-stop"
              cx={stop.x}
              cy={stop.y}
              r="5"
              fill="#0d47a1"
              stroke="#fff"
              strokeWidth="2"
              style={{ animationDelay: stop.delay }}
            />
          ))}
          <g className="tour-drive">
            <animateMotion dur="6.4s" repeatCount="indefinite" path={road} rotate="auto" calcMode="linear" />
            <TruckGlyph size={20} />
          </g>
          <g className="tour-truck-still" transform="translate(152.5 84) rotate(-7)">
            <TruckGlyph size={20} />
          </g>
        </svg>
      </div>
      <ul className="m-0 list-none space-y-1 p-0">
        {stops.map((stop, index) => (
          <li
            key={stop.label}
            className="tour-clock rounded-lg px-2.5 py-1.5 text-xs font-medium"
            style={{ animationDelay: `${index * 2.1}s` }}
          >
            {stop.label}
          </li>
        ))}
      </ul>
      <p className="text-xs leading-relaxed opacity-70">
        Past 48 hours, or if a value is missing, the risk is unknown. It is never treated as low.
      </p>
    </div>
  )
}

function RankScene() {
  const parts = [
    ['Wind', '38 mph gust', 'High', riskColors.high, '78%'],
    ['Rain', '0.04 in/hr', 'Low', riskColors.low, '22%'],
    ['Snow', '0 in/hr', 'Low', riskColors.low, '8%'],
  ]
  const order = [
    'Fewest No Travel miles',
    'Fewest Severe miles',
    'Fewest High miles',
    'Lowest distance-weighted average risk',
    'Shortest travel time',
  ]
  return (
    <div className="space-y-3">
      <ul className="m-0 list-none space-y-1.5 p-0">
        {parts.map(([name, detail, tier, color, width], index) => (
          <li key={name} className={`tour-rise tour-d${index + 2}`}>
            <div className="mb-0.5 flex items-baseline justify-between gap-2 text-xs">
              <span className="font-semibold">
                {name} <span className="font-normal opacity-60">{detail}</span>
              </span>
              <span className="font-semibold" style={{ color }}>
                {tier}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/15">
              <div className={`tour-bar tour-d${index + 3} h-full rounded-full`} style={{ width, backgroundColor: color }} />
            </div>
          </li>
        ))}
      </ul>
      <p className="tour-rise tour-d5 rounded-xl border border-current/10 bg-white/10 px-3 py-2 text-xs leading-relaxed my-4">
        Worst of the three is <span className="font-semibold" style={{ color: riskColors.high }}>High</span>. Gusts of
        55 mph or more are No Travel on their own. A load can raise wind further: 45–54 mph above 30,000 lb is No
        Travel, and 35–44 mph above 40,000 lb is at least Severe. At 32,000 lb this 38 mph gust stays High.
      </p>
      <ol className="m-0 list-none space-y-1 p-0">
        {order.map((rule, index) => (
          <li
            key={rule}
            className={`tour-rise tour-d${Math.min(index + 6, 8)} flex items-center gap-2 text-sm`}
          >
            <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[#0d47a1] text-[10px] font-bold text-white">
              {index + 1}
            </span>
            {rule}
          </li>
        ))}
      </ol>
    </div>
  )
}

function LayoutScene() {
  return (
    <div className="tour-rise tour-d2 overflow-hidden rounded-xl bg-[#0a1628] p-2 text-white">
      <div className="mb-1.5 flex items-center justify-between rounded-lg bg-white/10 px-2 py-1 text-[10px] font-semibold">
        <span>Spotter Weather Routing</span>
        <span className="rounded-full bg-white/15 px-1.5 py-0.5">Chicago → Indianapolis</span>
      </div>
      <div className="grid grid-cols-[5.5rem_1fr_5.5rem] gap-1.5">
        <div className="tour-rise tour-d3 rounded-lg bg-white/10 px-1.5 py-1.5 text-[9px] leading-tight text-white">
          <p className="font-bold">Plan</p>
          <p className="mt-1 opacity-70">Chicago</p>
          <p className="opacity-70">Indianapolis</p>
          <p className="opacity-70">32,000 lb</p>
        </div>
        <div className="tour-rise tour-d4 relative min-h-28 rounded-lg bg-[#16324f]">
          <svg viewBox="0 0 320 150" className="absolute inset-0 h-full w-full" aria-hidden>
            <path d="M24 96 C 110 96, 190 70, 296 78" fill="none" stroke="#66bb6a" strokeWidth={5} strokeLinecap="round" />
            <path d="M24 96 C 90 96, 150 28, 296 24" fill="none" stroke="#90caf9" strokeWidth={2} strokeLinecap="round" opacity={0.7} />
          </svg>
          <div className="absolute inset-x-1 bottom-1 rounded-md bg-white/15 px-1.5 py-1 text-[8px] text-white">
            <span className="font-bold">+0–48h</span>
            <span className="ml-1 rounded-full bg-[#0d47a1] px-1 py-0.5 font-semibold text-white">Hazard</span>
            <span className="ml-1 opacity-60">Wind · Rain · Snow</span>
          </div>
        </div>
        <div className="tour-rise tour-d5 rounded-lg bg-white/10 px-1.5 py-1.5 text-[9px] leading-tight text-white">
          <p className="font-bold">Route A</p>
          <p className="mt-1 opacity-70">Best balance of time and weather</p>
        </div>
      </div>
    </div>
  )
}
