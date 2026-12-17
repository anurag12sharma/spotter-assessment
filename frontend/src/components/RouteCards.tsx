import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import {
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

export function RouteCards({
  routes,
  selectedId,
  recommendedId,
  reason,
  onSelect,
}: Props) {
  return (
    <Box>
      <Typography variant="subtitle1" sx={{ fontWeight: 700 }} gutterBottom>
        Route options
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        {reason}
      </Typography>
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
              }}
            >
              <CardActionArea onClick={() => onSelect(route.id)}>
                <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                  <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                      Route {route.id}
                    </Typography>
                    <Stack direction="row" spacing={0.5}>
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
                        label={avg}
                        sx={{
                          bgcolor: riskColors[avg] ?? riskColors.unknown,
                          color: '#fff',
                        }}
                      />
                    </Stack>
                  </Stack>
                  <Typography variant="body2" color="text.secondary">
                    {route.duration_label} · {route.distance_mi} mi
                  </Typography>
                  <Typography variant="caption" component="div" sx={{ mt: 0.5 }}>
                    Severe {route.summary.severe_mi} mi · High {route.summary.high_mi} mi · No
                    travel {route.summary.no_travel_mi} mi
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