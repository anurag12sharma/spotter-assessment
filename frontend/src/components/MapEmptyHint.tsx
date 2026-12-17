import MapOutlinedIcon from '@mui/icons-material/MapOutlined'
import { Paper, Stack, Typography } from '@mui/material'

export function MapEmptyHint() {
  return (
    <Paper
      elevation={3}
      sx={{
        position: 'absolute',
        top: 14,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 1,
        px: 2,
        py: 1,
        pointerEvents: 'none',
        bgcolor: 'rgba(255,255,255,0.88)',
        backdropFilter: 'blur(6px)',
        maxWidth: 'min(92%, 420px)',
      }}
    >
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <MapOutlinedIcon color="primary" fontSize="small" />
        <Typography variant="body2" color="text.secondary">
          Plan a trip in the left panel — routes and weather appear here.
        </Typography>
      </Stack>
    </Paper>
  )
}