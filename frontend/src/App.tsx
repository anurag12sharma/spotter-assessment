import { planTrip } from '@/api/client'
import { AppShell, HudChip } from '@/components/AppShell'
import { GlassCard, GlassStyles } from '@/components/liquid-glass'
import {
  GlassDialog,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog'
import { GlassToaster, createToaster } from '@/components/liquid-glass/glass-toast'
import { DemoTour, hasSeenTour, markTourSeen } from '@/components/DemoTour'
import { MapView } from '@/components/MapView'
import { RouteCards } from '@/components/RouteCards'
import { TripForm, type TripFormValues } from '@/components/TripForm'
import type { PlanTripResponse } from '@/types'
import { Agentation } from 'agentation'
import { useMutation } from '@tanstack/react-query'
import { useCallback, useEffect, useState } from 'react'
import './App.css'

export const spotterToaster = createToaster()

function App() {
  const [result, setResult] = useState<PlanTripResponse | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [planSucceeded, setPlanSucceeded] = useState(false)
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

  const mobileMenu = (
    <>
      <GlassCard live tint={0.82} className="pointer-events-auto rounded-2xl p-3 shadow-lg">
        <TripForm
          loading={mutation.isPending}
          onSubmit={handleSubmit}
          submitError={null}
          planSucceeded={planSucceeded}
          compact
        />
      </GlassCard>
      {result && (
        <GlassCard live tint={0.82} className="pointer-events-auto max-h-72 overflow-y-auto rounded-2xl p-3 shadow-lg">
          <RouteCards
            plan={result}
            routes={result.routes}
            selectedId={selectedId}
            recommendedId={result.recommended_route_id}
            reason={result.recommendation_reason}
            departureAt={result.departure_at}
            onSelect={setSelectedId}
          />
        </GlassCard>
      )}
    </>
  )

  return (
  <>
      <GlassStyles />
      <GlassToaster toaster={spotterToaster} title="Spotter" />
      {result?.mock && (
        <p className="absolute top-0 z-50 w-full bg-amber-100 px-4 py-1 text-center text-sm text-amber-900">
          Mock mode — set HERE_API_KEY on the backend for live routing.
        </p>
      )}
      <AppShell
        topSummary={topSummary}
        mobileMenu={mobileMenu}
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
        routesPanel={
          result ? (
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

      <GlassDialog open={mutation.isPending} onOpenChange={() => {}} modal>
        <GlassDialogContent dim={0.35} className="text-center">
          <GlassDialogTitle>Planning your trip</GlassDialogTitle>
          <GlassDialogDescription>
            Fetching truck routes and sampling weather along the corridor… ({elapsed}s)
          </GlassDialogDescription>
          <div className="mx-auto mt-4 h-1.5 w-48 overflow-hidden rounded-full bg-neutral-200">
            <div
              className="h-full animate-pulse rounded-full bg-[#0d47a1] motion-reduce:animate-none"
              style={{ width: `${Math.min(95, 20 + elapsed * 3)}%` }}
            />
          </div>
        </GlassDialogContent>
      </GlassDialog>
      <DemoTour open={tourOpen && !mutation.isPending} onDismiss={dismissTour} />
      {import.meta.env.DEV && <Agentation endpoint="http://localhost:4747" />}
    </>
  )
}

export default App