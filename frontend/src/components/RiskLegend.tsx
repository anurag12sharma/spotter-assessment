import { Box, Stack, Typography } from '@mui/material'
import type { HeatmapLayer } from './HeatmapControls'

const labels: Record<HeatmapLayer, string> = {
  composite: 'Hazard index',
  wind: 'Wind (normalized)',
  rain: 'Rain intensity',
  snow: 'Snow intensity',
}

const stops = ['#2e7d32', '#f9a825', '#ef6c00', '#c62828']

interface Props {
  layer: HeatmapLayer
}

export function RiskLegend({ layer }: Props) {
  return (
    <Box
      sx={{
        position: 'absolute',
        top: 12,
        left: 12,
        bgcolor: 'rgba(255,255,255,0.92)',
        borderRadius: 1.5,
        px: 1.25,
        py: 1,
        boxShadow: 2,
        zIndex: 2,
      }}
    >
      <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>
        {labels[layer]}
      </Typography>
      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
        {stops.map((c) => (
          <Box key={c} sx={{ width: 28, height: 8, borderRadius: 0.5, bgcolor: c }} />
        ))}
        <Typography variant="caption" color="text.secondary">
          low → high
        </Typography>
      </Stack>
    </Box>
  )
}