interface Props {
  heading?: number
  playing?: boolean
  size?: 'sm' | 'md'
}

export function TruckMarker({ heading = 90, playing = false, size = 'md' }: Props) {
  return (
    <div
      className={`truck-3d ${size === 'sm' ? 'truck-3d--sm' : ''} ${playing ? 'truck-3d--playing' : ''}`}
      style={{ ['--heading' as string]: `${heading}deg` }}
      aria-hidden
    >
      <div className="truck-3d__scene">
        <div className="truck-3d__body">
          <div className="truck-3d__trailer">
            <span className="truck-3d__face truck-3d__face--top" />
            <span className="truck-3d__face truck-3d__face--side" />
            <span className="truck-3d__face truck-3d__face--front" />
          </div>
          <div className="truck-3d__cab">
            <span className="truck-3d__face truck-3d__face--top" />
            <span className="truck-3d__face truck-3d__face--side" />
          </div>
          <div className="truck-3d__hood">
            <span className="truck-3d__face truck-3d__face--top" />
          </div>
          <span className="truck-3d__wheel" style={{ left: '8%', top: '22%' }} />
          <span className="truck-3d__wheel" style={{ left: '8%', top: '68%' }} />
          <span className="truck-3d__wheel" style={{ left: '58%', top: '20%' }} />
          <span className="truck-3d__wheel" style={{ left: '78%', top: '20%' }} />
          <span className="truck-3d__wheel" style={{ left: '58%', top: '70%' }} />
          <span className="truck-3d__wheel" style={{ left: '78%', top: '70%' }} />
        </div>
      </div>
    </div>
  )
}