import { planTrip } from '@/api/client'
import { AppShell, HudChip } from '@/components/AppShell'
import { GlassStyles } from '@/components/liquid-glass'
import { GlassToaster } from '@/components/liquid-glass/glass-toast'
import { spotterToaster } from '@/spotter-toast'
import { DemoTour, hasSeenTour, markTourSeen } from '@/components/DemoTour'
import { PlanningDialog } from '@/components/PlanningDialog'
import { MapView } from '@/components/MapView'
import { RouteCards } from '@/components/RouteCards'
import { TripForm, type TripFormValues } from '@/components/TripForm'
import type { PlanTripResponse } from '@/types'
import { decidingStop } from '@/utils/tripInsights'
import { Agentation } from 'agentation'
import { useMutation } from '@tanstack/react-query'
import { useCallback, useEffect, useState } from 'react'
import './App.css'

function App() {
  const [result, setResult] = useState<PlanTripResponse | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [planSucceeded, setPlanSucceeded] = useState(false)
  const [mobileRoutesPulse, setMobileRoutesPulse] = useState(0)
  const [tourOpen, setTourOpen] = useState(() => !hasSeenTour())
  const [tourReplay, setTourReplay] = useState(0)

  const dismissTour = useCallback(() => {
    markTourSeen()
    setTourOpen(false)
  }, [])

  const mutation = useMutation({
    mutationFn: planTrip,
    onSuccess: (data) => {
      setResult(data)
      setSelectedId(data.recommended_route_id)
      setPlanSucceeded(true)
      setMobileRoutesPulse((n) => n + 1)
      spotterToaster('Route planned', {
        description: `Recommended: Route ${data.recommended_route_id}`,
      })
    },
    onError: (err: unknown) => {
      const msg =
        err && typeof err === 'object' && 'response' in err
          ? String((err as { response?: { data?: { error?: string } } }).response?.data?.error)
          : 'Failed to plan trip'
      spotterToaster('Planning failed', {
        description: msg || 'Failed to plan trip',
      })
    },
  })

  useEffect(() => {
    if (mutation.isPending) {
      setTourOpen(false)
      return
    }
    if (!hasSeenTour()) setTourOpen(true)
  }, [mutation.isPending])

  useEffect(() => {
    if (tourReplay === 0) return
    setTourOpen(true)
  }, [tourReplay])

  const handleSubmit = (values: TripFormValues) => {
    mutation.mutate({
      origin: { label: values.origin.label, lat: values.origin.lat, lng: values.origin.lng },
      destination: {
        label: values.destination.label,
        lat: values.destination.lat,
        lng: values.destination.lng,
      },
      departure_at: values.departureIso,
      load_weight_lb: values.loadWeightLb,
      checkpoint_interval_mi: values.intervalMi,
      include_heatmap: true,
    })
  }

  const topSummary =
    result && !mutation.isPending ? (
      <>
        <HudChip label={`${result.origin.label.split(',')[0]} → ${result.destination.label.split(',')[0]}`} />
      </>
    ) : null

  const routeCards = result ? (
    <RouteCards
      plan={result}
      routes={result.routes}
      selectedId={selectedId}
      recommendedId={result.recommended_route_id}
      reason={result.recommendation_reason}
      departureAt={result.departure_at}
      onSelect={setSelectedId}
    />
  ) : null

  return (
  <>
      <GlassStyles />
      <GlassToaster toaster={spotterToaster} title="Spotter" />
      {result?.mock && (
        <p className="absolute top-[env(safe-area-inset-top,0px)] z-50 w-full bg-amber-100 px-4 py-1 text-center text-sm text-amber-900">
          Mock mode — set HERE_API_KEY on the backend for live routing.
        </p>
      )}
      <AppShell
        topSummary={topSummary}
        hasRoutes={!!result}
        planJustSucceeded={mobileRoutesPulse}
        onShowTour={() => {
          if (!mutation.isPending) setTourReplay((count) => count + 1)
        }}
        planPanel={
          <TripForm
            loading={mutation.isPending}
            onSubmit={handleSubmit}
            submitError={null}
            planSucceeded={planSucceeded}
          />
        }
        mobilePlanPanel={
          <TripForm
            loading={mutation.isPending}
            onSubmit={handleSubmit}
            submitError={null}
            planSucceeded={planSucceeded}
            compact
          />
        }
        routesPanel={routeCards}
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
            decision={result ? decidingStop(result) : null}
          />
        }
      />

      <PlanningDialog open={mutation.isPending} />
      <DemoTour open={tourOpen && !mutation.isPending} onDismiss={dismissTour} />
      {import.meta.env.DEV && <Agentation endpoint="http://localhost:4747" />}
    </>
  )
}

export default App