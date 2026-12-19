import type { ReactNode } from 'react'

export function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-current/10 bg-black/15 px-1.5 py-2 text-center">
      <p className="text-[9px] font-semibold uppercase tracking-wide opacity-70">{label}</p>
      <p className="mt-1 text-sm font-bold leading-tight tabular-nums">{value}</p>
    </div>
  )
}

export function PanelSectionTitle({ children }: { children: ReactNode }) {
  return (
    <p className="text-center text-[10px] font-semibold uppercase tracking-wide opacity-75">{children}</p>
  )
}

export function ArrivalStrip({
  icon,
  children,
}: {
  icon: ReactNode
  children: ReactNode
}) {
  return (
    <div className="mt-2 flex items-center justify-center gap-2 rounded-xl border border-current/10 bg-black/15 px-2.5 py-2 text-[12px]">
      <span className="shrink-0 opacity-80">{icon}</span>
      <span className="text-center leading-snug">{children}</span>
    </div>
  )
}

export function PanelCardHeader({
  icon,
  eyebrow,
  title,
  badge,
  iconWrapClassName = 'bg-[#0d47a1]/35',
}: {
  icon: ReactNode
  eyebrow: string
  title: string
  badge: ReactNode
  iconWrapClassName?: string
}) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-current/10 pb-3">
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <span
          className={`flex size-9 shrink-0 items-center justify-center rounded-full ${iconWrapClassName}`}
        >
          {icon}
        </span>
        <div className="min-w-0 text-left">
          <p className="text-[10px] font-semibold uppercase tracking-wide opacity-90">{eyebrow}</p>
          <p className="mt-0.5 text-sm font-semibold leading-tight">{title}</p>
        </div>
      </div>
      {badge}
    </div>
  )
}