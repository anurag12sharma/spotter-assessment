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
  playing: boolean
  layer: HeatmapLayer
  onHourChange: (h: number) => void
  onPlayingChange: (p: boolean) => void
  onLayerChange: (l: HeatmapLayer) => void
}

export function HeatmapControls({
  hour,
  playing,
  layer,
  onHourChange,
  onPlayingChange,
  onLayerChange,
}: Props) {
  const timer = useRef<number | null>(null)

  useEffect(() => {
    if (!playing) {
      if (timer.current) window.clearInterval(timer.current)
      return
    }
    timer.current = window.setInterval(() => {
      onHourChange(hour >= 48 ? 0 : hour + 1)
    }, 350)
    return () => {
      if (timer.current) window.clearInterval(timer.current)
    }
  }, [playing, hour, onHourChange])

  return (
    <Box
      sx={{
        position: 'absolute',
        left: 16,
        right: 16,
        bottom: 16,
        bgcolor: 'rgba(255,255,255,0.94)',
        borderRadius: 2,
        p: 1.5,
        boxShadow: 2,
        zIndex: 2,
      }}
    >
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
          Corridor forecast
        </Typography>
        <Chip size="small" label={`+${hour}h`} />
        <Box sx={{ flex: 1 }} />
        <IconButton size="small" onClick={() => onPlayingChange(!playing)}>
          {playing ? <PauseIcon /> : <PlayArrowIcon />}
        </IconButton>
      </Stack>
      <Slider
        value={hour}
        min={0}
        max={48}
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
        <ToggleButton value="composite">Hazard index</ToggleButton>
        <ToggleButton value="wind">Wind</ToggleButton>
        <ToggleButton value="rain">Rain</ToggleButton>
        <ToggleButton value="snow">Snow</ToggleButton>
      </ToggleButtonGroup>
    </Box>
  )
}