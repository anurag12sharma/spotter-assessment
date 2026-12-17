import { fetchAutosuggest, resolveGeocode } from '@/api/client'
import { GlassButton, GlassCard } from '@/components/liquid-glass'
import { GlassSelect } from '@/components/liquid-glass/glass-select'
import { GlassDateReel } from '@/components/liquid-glass/glass-date-reel'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import { RangeSlider } from '@/components/liquid-glass/controls/RangeSlider'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import dayjs from 'dayjs'
import { MapPin, Target } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import type { AutosuggestItem } from '@/types'

export interface TripFormValues {
  origin: AutosuggestItem
  destination: AutosuggestItem
  departureIso: string
  loadWeightLb: number
  intervalMi: 10 | 25 | 50
}

interface Props {
  loading: boolean
  onSubmit: (values: TripFormValues) => void
  submitError?: string | null
  planSucceeded?: boolean
}

function useDebouncedSearch(fn: (q: string) => void, ms: number) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const fnRef = useRef(fn)
  fnRef.current = fn
  return useCallback((q: string) => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => fnRef.current(q), ms)
  }, [ms])
}

async function ensurePlace(
  selected: AutosuggestItem | null,
  typed: string,
): Promise<AutosuggestItem> {
  if (selected) return selected
  const q = typed.trim()
  if (q.length < 2) throw new Error('Enter origin and destination (at least 2 characters each)')
  return resolveGeocode(q)
}

function SuggestList({
  items,
  onPick,
}: {
  items: AutosuggestItem[]
  onPick: (item: AutosuggestItem) => void
}) {
  if (!items.length) return null
  return (
    <GlassCard className="absolute top-full right-0 left-0 z-50 mt-1 max-h-48 overflow-y-auto rounded-xl p-1 shadow-lg">
      <ul className="m-0 list-none p-0">
        {items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              className="w-full rounded-lg px-3 py-2 text-left text-sm text-neutral-800 hover:bg-black/5"
              onClick={() => onPick(item)}
            >
              {item.label}
            </button>
          </li>
        ))}
      </ul>
    </GlassCard>
  )
}

export function TripForm({ loading, onSubmit, submitError, planSucceeded }: Props) {
  const [origin, setOrigin] = useState<AutosuggestItem | null>(null)
  const [destination, setDestination] = useState<AutosuggestItem | null>(null)
  const [originInput, setOriginInput] = useState('')
  const [destInput, setDestInput] = useState('')
  const [originOptions, setOriginOptions] = useState<AutosuggestItem[]>([])
  const [destOptions, setDestOptions] = useState<AutosuggestItem[]>([])
  const [showOriginList, setShowOriginList] = useState(false)
  const [showDestList, setShowDestList] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const [departureIso, setDepartureIso] = useState(() =>
    dayjs().add(2, 'hour').format('YYYY-MM-DDTHH:mm'),
  )
  const [loadWeightLb, setLoadWeightLb] = useState(32000)
  const [intervalMi, setIntervalMi] = useState<'10' | '25' | '50'>('25')

  const searchOrigin = useCallback(async (q: string) => {
    if (q.trim().length < 2) {
      setOriginOptions([])
      return
    }
    try {
      setOriginOptions(await fetchAutosuggest(q))
    } catch {
      setOriginOptions([])
      setLocalError('Could not reach location search API. Is Django running on port 8000?')
    }
  }, [])

  const searchDest = useCallback(async (q: string) => {
    if (q.trim().length < 2) {
      setDestOptions([])
      return
    }
    try {
      setDestOptions(await fetchAutosuggest(q))
    } catch {
      setDestOptions([])
      setLocalError('Could not reach location search API. Is Django running on port 8000?')
    }
  }, [])

  const debouncedOrigin = useDebouncedSearch(searchOrigin, 280)
  const debouncedDest = useDebouncedSearch(searchDest, 280)

  const handlePlan = async () => {
    setLocalError(null)
    if (originInput.trim().length < 2 || destInput.trim().length < 2) {
      setLocalError('Enter at least 2 characters for origin and destination')
      return
    }
    try {
      const o = await ensurePlace(origin, originInput)
      const d = await ensurePlace(destination, destInput)
      setOrigin(o)
      setDestination(d)
      onSubmit({
        origin: o,
        destination: d,
        departureIso,
        loadWeightLb,
        intervalMi: Number(intervalMi) as 10 | 25 | 50,
      })
    } catch (e) {
      setLocalError(e instanceof Error ? e.message : 'Could not resolve locations')
    }
  }

  const err = localError || submitError

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        void handlePlan()
      }}
    >
      <div>
        <h2 className="text-lg font-bold text-neutral-900">Plan trip</h2>
        <p className="mt-1 text-sm text-neutral-600">
          Compare three truck routes with weather sampled at checkpoints.
        </p>
      </div>

      {err && (
        <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-800" role="alert">
          {err}
        </p>
      )}

      <Field>
        <FieldLabel className="mb-1.5 text-sm font-medium text-neutral-800">Origin</FieldLabel>
        <div className="relative">
          <GlassInput
            className="w-full"
            placeholder="e.g. Dallas, TX"
            value={originInput}
            onValueChange={(v) => {
              setOriginInput(v)
              setOrigin(null)
              setShowOriginList(true)
              debouncedOrigin(v)
            }}
            onFocus={() => setShowOriginList(true)}
            onBlur={() => window.setTimeout(() => setShowOriginList(false), 150)}
            start={<MapPin className="size-4 text-[#0d47a1]" aria-hidden />}
            aria-label="Origin"
          />
          {showOriginList && (
            <SuggestList
              items={originOptions}
              onPick={(item) => {
                setOrigin(item)
                setOriginInput(item.label)
                setShowOriginList(false)
              }}
            />
          )}
        </div>
      </Field>

      <Field>
        <FieldLabel className="mb-1.5 text-sm font-medium text-neutral-800">Destination</FieldLabel>
        <div className="relative">
          <GlassInput
            className="w-full"
            placeholder="e.g. Houston, TX"
            value={destInput}
            onValueChange={(v) => {
              setDestInput(v)
              setDestination(null)
              setShowDestList(true)
              debouncedDest(v)
            }}
            onFocus={() => setShowDestList(true)}
            onBlur={() => window.setTimeout(() => setShowDestList(false), 150)}
            start={<Target className="size-4 text-[#ef6c00]" aria-hidden />}
            aria-label="Destination"
          />
          {showDestList && (
            <SuggestList
              items={destOptions}
              onPick={(item) => {
                setDestination(item)
                setDestInput(item.label)
                setShowDestList(false)
              }}
            />
          )}
        </div>
      </Field>

      <Field>
        <FieldLabel className="mb-2 text-sm font-medium text-neutral-800">Departure</FieldLabel>
        <GlassDateReel
          aria-label="Departure date and time"
          value={departureIso}
          onValueChange={(v) => v && setDepartureIso(v)}
          className="w-full"
          intro={false}
        />
      </Field>

      <RangeSlider
        label="Load weight (lb)"
        value={loadWeightLb}
        onChange={setLoadWeightLb}
        min={0}
        max={80000}
        step={500}
        showValue
        color="#0d47a1"
        lensScale={0.75}
      />

      <GlassSelect
        label="Weather checkpoint interval"
        className="w-full"
        value={intervalMi}
        onValueChange={(v) => v && setIntervalMi(v as '10' | '25' | '50')}
        options={[
          { value: '10', label: 'Every 10 miles' },
          { value: '25', label: 'Every 25 miles' },
          { value: '50', label: 'Every 50 miles' },
        ]}
      />

      <GlassButton
        type="submit"
        material="tinted"
        size="lg"
        className="w-full bg-[#0d47a1] text-white"
        disabled={loading}
      >
        {loading ? 'Planning…' : planSucceeded ? 'Re-plan route' : 'Plan safest route'}
      </GlassButton>
    </form>
  )
}