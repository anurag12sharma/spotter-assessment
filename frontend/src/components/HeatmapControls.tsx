import PauseIcon from '@mui/icons-material/Pause'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import {
  Box,
  Chip,
  IconButton,
  Slider,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { useEffect, useRef } from 'react'

export type HeatmapLayer = 'composite' | 'wind' | 'rain' | 'snow'

interface Props {
  hour: number
  maxHour: number
  validAtLabel: string | null
  playing: boolean
  layer: HeatmapLayer
  onHourChange: (h: number) => void
  onPlayingChange: (p: boolean) => void
  onLayerChange: (l: HeatmapLayer) => void
}

export function HeatmapControls({
  hour,
  maxHour,
  validAtLabel,
  playing,
  layer,
  onHourChange,
  onPlayingChange,
  onLayerChange,
}: Props) {
  const onHourRef = useRef(onHourChange)
  const hourRef = useRef(hour)
  const maxRef = useRef(maxHour)
  onHourRef.current = onHourChange
  hourRef.current = hour
  maxRef.current = maxHour

  useEffect(() => {
    if (!playing) return
    const id = window.setInterval(() => {
      const cap = maxRef.current
      const next = hourRef.current >= cap ? 0 : hourRef.current + 1
      onHourRef.current(next)
    }, 450)
    return () => window.clearInterval(id)
  }, [playing, maxHour])

  return (
    <Box
      sx={{
        position: 'absolute',
        left: 16,
        right: 16,
        bottom: 16,
        bgcolor: 'rgba(255,255,255,0.96)',
        borderRadius: 2,
        p: 1.5,
        boxShadow: '0 8px 28px rgba(15,23,42,0.12)',
        zIndex: 2,
      }}
    >
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 0.5, flexWrap: 'wrap' }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
          Timeline scrubber
        </Typography>
        <Chip size="small" color="primary" label={`+${hour}h from departure`} />
        {validAtLabel && (
          <Chip size="small" variant="outlined" label={validAtLabel} sx={{ maxWidth: '100%' }} />
        )}
        <Box sx={{ flex: 1, minWidth: 8 }} />
        <IconButton size="small" onClick={() => onPlayingChange(!playing)} aria-label="Play forecast">
          {playing ? <PauseIcon /> : <PlayArrowIcon />}
        </IconButton>
      </Stack>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
        Move the slider to fast-forward your trip and preview corridor weather. The truck marker shows
        where you&apos;d be on the selected route; hazard clouds update for that forecast hour.
      </Typography>
      <Slider
        value={hour}
        min={0}
        max={maxHour}
        step={1}
        valueLabelDisplay="auto"
        valueLabelFormat={(v) => `+${v}h`}
        onChange={(_, v) => onHourChange(v as number)}
        aria-label="Forecast hours from departure"
      />
      <ToggleButtonGroup
        size="small"
        exclusive
        value={layer}
        onChange={(_, v) => v && onLayerChange(v)}
        sx={{ mt: 0.5 }}
      >
        <ToggleButton value="composite">Hazard</ToggleButton>
        <ToggleButton value="wind">Wind</ToggleButton>
        <ToggleButton value="rain">Rain</ToggleButton>
        <ToggleButton value="snow">Snow</ToggleButton>
      </ToggleButtonGroup>
    </Box>
  )
}