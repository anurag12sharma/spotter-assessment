import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import {
  Alert,
  Box,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  Stack,
  Typography,
} from '@mui/material'
import type { RouteOption } from '../types'
import { riskColors } from '../theme'

interface Props {
  routes: RouteOption[]
  selectedId: string | null
  recommendedId: string
  reason: string
  onSelect: (id: string) => void
}

function riskBar(route: RouteOption) {
  const s = route.summary
  const total =
    s.severe_mi + s.high_mi + s.moderate_mi + s.low_mi + s.unknown_mi + s.no_travel_mi || 1
  return [
    { key: 'severe', pct: (s.severe_mi / total) * 100, color: riskColors.severe },
    { key: 'high', pct: (s.high_mi / total) * 100, color: riskColors.high },
    { key: 'mod', pct: (s.moderate_mi / total) * 100, color: riskColors.moderate },
  ]
}

export function RouteCards({
  routes,
  selectedId,
  recommendedId,
  reason,
  onSelect,
}: Props) {
  return (
    <Box>
      <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>
        Route comparison
      </Typography>
      <Alert severity="info" sx={{ mb: 1.5, py: 0.5 }}>
        <Typography variant="body2">{reason}</Typography>
      </Alert>
      <Stack spacing={1.25}>
        {routes.map((route) => {
          const selected = route.id === selectedId
          const recommended = route.id === recommendedId
          const avg = route.summary.average_risk_label
          return (
            <Card
              key={route.id}
              variant="outlined"
              sx={{
                borderColor: selected ? 'primary.main' : 'divider',
                borderWidth: selected ? 2 : 1,
                bgcolor: recommended ? 'rgba(21,101,192,0.04)' : 'background.paper',
              }}
            >
              <CardActionArea onClick={() => onSelect(route.id)}>
                <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                  <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <Box>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                        Route {route.id}
                      </Typography>
                      <Typography variant="h6" sx={{ fontWeight: 700, color: 'primary.main' }}>
                        {route.duration_label}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {route.distance_mi} mi
                      </Typography>
                    </Box>
                    <Stack spacing={0.5} sx={{ alignItems: 'flex-end' }}>
                      {recommended && (
                        <Chip
                          size="small"
                          color="primary"
                          icon={<CheckCircleIcon />}
                          label="Recommended"
                        />
                      )}
                      <Chip
                        size="small"
                        label={`Avg ${avg}`}
                        sx={{
                          bgcolor: riskColors[avg] ?? riskColors.unknown,
                          color: '#fff',
                          textTransform: 'capitalize',
                        }}
                      />
                    </Stack>
                  </Stack>
                  <Stack direction="row" sx={{ mt: 1, height: 6, borderRadius: 1, overflow: 'hidden' }}>
                    {riskBar(route).map((seg) => (
                      <Box
                        key={seg.key}
                        sx={{ width: `${seg.pct}%`, bgcolor: seg.color, minWidth: seg.pct > 0 ? 4 : 0 }}
                      />
                    ))}
                  </Stack>
                  <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.75 }}>
                    Severe {route.summary.severe_mi} mi · High {route.summary.high_mi} mi · No travel{' '}
                    {route.summary.no_travel_mi} mi
                  </Typography>
                </CardContent>
              </CardActionArea>
            </Card>
          )
        })}
      </Stack>
    </Box>
  )
}