import { Alert, Paper, Snackbar } from '@mui/material'
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider'
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs'
import { useMutation } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { planTrip } from './api/client'
import { AppShell } from './components/AppShell'
import { MapView } from './components/MapView'
import { RouteCards } from './components/RouteCards'
import { TripForm, type TripFormValues } from './components/TripForm'
import type { PlanTripResponse } from './types'
import './App.css'

function App() {
  const [result, setResult] = useState<PlanTripResponse | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [elapsed, setElapsed] = useState(0)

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

  useEffect(() => {
    if (!mutation.isPending) {
      setElapsed(0)
      return
    }
    const t0 = Date.now()
    const id = window.setInterval(() => setElapsed(Math.floor((Date.now() - t0) / 1000)), 1000)
    return () => window.clearInterval(id)
  }, [mutation.isPending])

  const handleSubmit = (values: TripFormValues) => {
    setError(null)
    mutation.mutate({
      origin: { label: values.origin.label, lat: values.origin.lat, lng: values.origin.lng },
      destination: {
        label: values.destination.label,
        lat: values.destination.lat,
        lng: values.destination.lng,
      },
      departure_at: values.departure.toISOString(),
      load_weight_lb: values.loadWeightLb,
      checkpoint_interval_mi: values.intervalMi,
      include_heatmap: true,
    })
  }

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      {result?.mock && (
        <Alert severity="info" sx={{ borderRadius: 0 }}>
          Mock mode — set HERE_API_KEY on the backend for live routing.
        </Alert>
      )}
      <AppShell
        sidebar={
          <>
            <Paper sx={{ p: 2 }}>
              <TripForm
                loading={mutation.isPending}
                onSubmit={handleSubmit}
                submitError={error}
              />
              {mutation.isPending && (
                <Alert severity="info" sx={{ mt: 2 }}>
                  Planning… {elapsed}s (weather sampling can take up to a minute)
                </Alert>
              )}
            </Paper>
            {result && (
              <Paper sx={{ p: 2, flex: 1 }}>
                <RouteCards
                  routes={result.routes}
                  selectedId={selectedId}
                  recommendedId={result.recommended_route_id}
                  reason={result.recommendation_reason}
                  onSelect={setSelectedId}
                />
              </Paper>
            )}
          </>
        }
        map={
          <MapView
            routes={result?.routes ?? []}
            selectedId={selectedId}
            heatmap={result?.heatmap ?? null}
            bbox={result?.corridor_bbox ?? null}
            origin={result?.origin ?? null}
            destination={result?.destination ?? null}
            departureAt={result?.departure_at ?? null}
            planToken={
              result
                ? `${result.departure_at}-${result.origin.lat}-${result.destination.lat}`
                : null
            }
            planning={mutation.isPending}
          />
        }
      />
      <Snackbar
        open={Boolean(error) && !mutation.isPending}
        autoHideDuration={8000}
        onClose={() => setError(null)}
        message={error}
      />
    </LocalizationProvider>
  )
}

export default App