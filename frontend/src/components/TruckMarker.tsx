import type { SVGProps } from 'react'

const TRUCK_PATH =
  'M18 18.5a1.5 1.5 0 0 1-1.5-1.5a1.5 1.5 0 0 1 1.5-1.5a1.5 1.5 0 0 1 1.5 1.5a1.5 1.5 0 0 1-1.5 1.5m1.5-9l1.96 2.5H17V9.5m-11 9A1.5 1.5 0 0 1 4.5 17A1.5 1.5 0 0 1 6 15.5A1.5 1.5 0 0 1 7.5 17A1.5 1.5 0 0 1 6 18.5M20 8h-3V4H3c-1.11 0-2 .89-2 2v11h2a3 3 0 0 0 3 3a3 3 0 0 0 3-3h6a3 3 0 0 0 3 3a3 3 0 0 0 3-3h2v-5z'

interface Props {
  heading?: number
  playing?: boolean
  size?: 'sm' | 'md'
  color?: string
}

export function TruckIcon({ width = 24, height = 24, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={width} height={height} viewBox="0 0 24 24" {...props}>
      <path fill="currentColor" d={TRUCK_PATH} />
    </svg>
  )
}

/** Same truck, drawn inside another svg (the tour timeline). The nose points east. */
export function TruckGlyph({ size = 20, color = '#f8fafc' }: { size?: number; color?: string }) {
  const half = size / 2
  return (
    <svg x={-half} y={-half} width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path fill={color} d={TRUCK_PATH} />
    </svg>
  )
}

export function TruckMarker({ heading = 90, playing = false, size = 'md', color }: Props) {
  const px = size === 'sm' ? 26 : 34
  return (
    <TruckIcon
      width={px}
      height={px}
      color={color}
      className={`truck-marker${playing ? ' truck-marker--playing' : ''}`}
      style={{ color, transform: `rotate(${heading - 90}deg)` }}
      aria-hidden
    />
  )
}
