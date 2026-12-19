export function formatDriveDuration(totalSeconds: number): string {
  const m = Math.round(totalSeconds / 60)
  const h = Math.floor(m / 60)
  const rem = m % 60
  return h > 0 ? `${h}h ${rem}m` : `${rem} min`
}

interface RouteSide {
  id: string
  durationSeconds: number
  emphasis?: 'winner' | 'active' | 'neutral'
}

interface DurationCompareProps {
  left: RouteSide
  right: RouteSide
  className?: string
}

function tileClass(emphasis: RouteSide['emphasis']) {
  if (emphasis === 'winner') {
    return 'border-emerald-400/35 bg-emerald-500/20'
  }
  if (emphasis === 'active') {
    return 'border-sky-400/40 bg-sky-500/20'
  }
  return 'border-current/10 bg-black/15'
}

export function RouteDurationCompare({ left, right, className = '' }: DurationCompareProps) {
  return (
    <div className={`grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2 ${className}`}>
      <div className={`rounded-xl border px-2 py-2.5 text-center ${tileClass(left.emphasis)}`}>
        <p className="text-[10px] font-semibold tracking-wide uppercase opacity-80">Route {left.id}</p>
        <p className="mt-1 text-lg font-bold tabular-nums leading-none">
          {formatDriveDuration(left.durationSeconds)}
        </p>
      </div>
      <span className="px-0.5 text-[10px] font-bold uppercase tracking-wider opacity-50">vs</span>
      <div className={`rounded-xl border px-2 py-2.5 text-center ${tileClass(right.emphasis)}`}>
        <p className="text-[10px] font-semibold tracking-wide uppercase opacity-75">Route {right.id}</p>
        <p className="mt-1 text-lg font-bold tabular-nums leading-none opacity-95">
          {formatDriveDuration(right.durationSeconds)}
        </p>
      </div>
    </div>
  )
}