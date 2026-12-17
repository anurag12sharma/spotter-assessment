import { Alert, Box, Container, Paper, Snackbar } from '@mui/material'
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider'
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { planTrip } from './api/client'
import { MapView } from './components/MapView'
import { RouteCards } from './components/RouteCards'
import { TripForm, type TripFormValues } from './components/TripForm'
import type { PlanTripResponse } from './types'
import './App.css'

function App() {
  const [result, setResult] = useState<PlanTripResponse | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const mutation = useMutation({
    mutationFn: planTrip,
    onSuccess: (data) => {
      setResult(data)
      setSelectedId(data.recommended_route_id)
      setError(null)
    },
    onError: (err: unknown) => {
      const msg =
        err && typeof err === 'object' && 'response' in err
          ? String((err as { response?: { data?: { error?: string } } }).response?.data?.error)
          : 'Failed to plan trip'
      setError(msg || 'Failed to plan trip')
    },
  })

  const handleSubmit = (values: TripFormValues) => {
    mutation.mutate({
      origin: { label: values.origin!.label, lat: values.origin!.lat, lng: values.origin!.lng },
      destination: {
        label: values.destination!.label,
        lat: values.destination!.lat,
        lng: values.destination!.lng,
      },
      departure_at: values.departure.toISOString(),
      load_weight_lb: values.loadWeightLb,
      checkpoint_interval_mi: values.intervalMi,
      include_heatmap: true,
    })
  }

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', py: 2 }}>
        <Container maxWidth="xl">
          {result?.mock && (
            <Alert severity="info" sx={{ mb: 2 }}>
              Running with mock data — set HERE_API_KEY on the backend for live routing and weather.
            </Alert>
          )}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: 'minmax(320px, 380px) 1fr' },
              gap: 2,
              alignItems: 'start',
            }}
          >
            <Box>
              <Paper sx={{ p: 2, mb: 2 }}>
                <TripForm loading={mutation.isPending} onSubmit={handleSubmit} />
              </Paper>
              {result && (
                <Paper sx={{ p: 2 }}>
                  <RouteCards
                    routes={result.routes}
                    selectedId={selectedId}
                    recommendedId={result.recommended_route_id}
                    reason={result.recommendation_reason}
                    onSelect={setSelectedId}
                  />
                </Paper>
              )}
            </Box>
            <Paper sx={{ height: { xs: 480, md: 'calc(100vh - 48px)' }, overflow: 'hidden' }}>
              <MapView
                routes={result?.routes ?? []}
                selectedId={selectedId}
                heatmap={result?.heatmap ?? null}
                bbox={result?.corridor_bbox ?? null}
              />
            </Paper>
          </Box>
        </Container>
        <Snackbar
          open={Boolean(error)}
          autoHideDuration={6000}
          onClose={() => setError(null)}
          message={error}
        />
      </Box>
    </LocalizationProvider>
  )
}

export default App