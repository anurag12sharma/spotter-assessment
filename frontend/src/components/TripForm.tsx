import { fetchAutosuggest, resolveGeocode } from '@/api/client'
import { GlassButton, GlassCard } from '@/components/liquid-glass'
import { GlassSelect } from '@/components/liquid-glass/glass-select'
import { GlassDateReel } from '@/components/liquid-glass/glass-date-reel'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import { RangeSlider } from '@/components/liquid-glass/controls/RangeSlider'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import dayjs from 'dayjs'
import { MapPin, Target } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { spotterToaster } from '@/spotter-toast'
import { useSpotterLiteMode } from '@/hooks/useSpotterLiteMode'
import type { AutosuggestItem } from '@/types'

function toastFormError(description: string) {
  spotterToaster('Check your trip', { description })
}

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
  compact?: boolean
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
  liteMode,
}: {
  items: AutosuggestItem[]
  onPick: (item: AutosuggestItem) => void
  liteMode: boolean
}) {
  if (!items.length) return null
  return (
    <GlassCard live={!liteMode} blur={4} tint={0.82} className="absolute top-full right-0 left-0 z-50 mt-1 max-h-40 rounded-xl p-1 shadow-lg">
      <ul className="relative z-10 m-0 max-h-[9.5rem] list-none overflow-x-hidden overflow-y-auto overscroll-contain p-0">
        {items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              className="w-full rounded-lg px-3 py-1.5 text-left text-sm hover:bg-black/5"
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

const fieldLabel = 'mb-1 text-xs font-semibold'

export function TripForm({ loading, onSubmit, submitError, planSucceeded, compact }: Props) {
  const liteMode = useSpotterLiteMode()
  const sliderLens = liteMode ? 0 : 0.65
  const [origin, setOrigin] = useState<AutosuggestItem | null>(null)
  const [destination, setDestination] = useState<AutosuggestItem | null>(null)
  const [originInput, setOriginInput] = useState('')
  const [destInput, setDestInput] = useState('')
  const [originOptions, setOriginOptions] = useState<AutosuggestItem[]>([])
  const [destOptions, setDestOptions] = useState<AutosuggestItem[]>([])
  const [showOriginList, setShowOriginList] = useState(false)
  const [showDestList, setShowDestList] = useState(false)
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
      toastFormError('Could not reach location search API. Is Django running on port 8000?')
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
      toastFormError('Could not reach location search API. Is Django running on port 8000?')
    }
  }, [])

  const debouncedOrigin = useDebouncedSearch(searchOrigin, 280)
  const debouncedDest = useDebouncedSearch(searchDest, 280)

  useEffect(() => {
    if (submitError) toastFormError(submitError)
  }, [submitError])

  const handlePlan = async () => {
    if (originInput.trim().length < 2 || destInput.trim().length < 2) {
      toastFormError('Enter at least 2 characters for origin and destination')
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
      toastFormError(e instanceof Error ? e.message : 'Could not resolve locations')
    }
  }

  return (
    <form
      className="spotter-form"
      autoComplete="off"
      onSubmit={(e) => {
        e.preventDefault()
        void handlePlan()
      }}
    >
      <input
        type="text"
        name="spotter_honeypot"
        autoComplete="off"
        tabIndex={-1}
        aria-hidden
        className="pointer-events-none absolute h-0 w-0 opacity-0"
      />
      {!compact && (
        <div>
          <h2 className="text-sm font-bold">Plan Trip</h2>
          {/* <p className="text-xs opacity-80">Three truck routes · weather at each stop</p> */}
        </div>
      )}

      <Field>
        <FieldLabel className={fieldLabel}>Origin</FieldLabel>
        <div className="relative">
          <GlassInput
            className="w-full"
            size="sm"
            clearable={false}
            placeholder="Dallas, TX"
            name="spotter-from"
            autoComplete="off"
            type="search"
            data-lpignore="true"
            data-1p-ignore
            autoCorrect="off"
            spellCheck={false}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={showOriginList}
            value={originInput}
            onValueChange={(v) => {
              setOriginInput(v)
              setOrigin(null)
              setShowOriginList(true)
              debouncedOrigin(v)
            }}
            onFocus={() => setShowOriginList(true)}
            onBlur={() => window.setTimeout(() => setShowOriginList(false), 150)}
            start={<MapPin className="size-3.5" aria-hidden />}
            aria-label="Origin"
          />
          {showOriginList && (
            <SuggestList
              liteMode={liteMode}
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
        <FieldLabel className={fieldLabel}>Destination</FieldLabel>
        <div className="relative">
          <GlassInput
            className="w-full"
            size="sm"
            clearable={false}
            placeholder="Houston, TX"
            name="spotter-to"
            autoComplete="off"
            type="search"
            data-lpignore="true"
            data-1p-ignore
            autoCorrect="off"
            spellCheck={false}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={showDestList}
            value={destInput}
            onValueChange={(v) => {
              setDestInput(v)
              setDestination(null)
              setShowDestList(true)
              debouncedDest(v)
            }}
            onFocus={() => setShowDestList(true)}
            onBlur={() => window.setTimeout(() => setShowDestList(false), 150)}
            start={<Target className="size-3.5" aria-hidden />}
            aria-label="Destination"
          />
          {showDestList && (
            <SuggestList
              liteMode={liteMode}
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
        <FieldLabel className={fieldLabel}>Departure</FieldLabel>
        <GlassDateReel
          aria-label="Departure date and time"
          value={departureIso}
          onValueChange={(v) => v && setDepartureIso(v)}
          className="spotter-date-reel w-full max-w-full"
          intro={false}
        />
      </Field>

      <div className="spotter-load-slider">
        <RangeSlider
          label="Load (lb)"
          value={loadWeightLb}
          onChange={setLoadWeightLb}
          min={0}
          max={80000}
          step={500}
          showValue
          editableValue
          size="sm"
          color="#0d47a1"
          lensScale={sliderLens}
          motionSmoothing={liteMode ? 0 : 80}
        />
      </div>

      <GlassSelect
        label="Weather checks"
        className="w-full"
        value={intervalMi}
        onValueChange={(v) => v && setIntervalMi(v as '10' | '25' | '50')}
        options={[
          { value: '10', label: 'Every 10 mi' },
          { value: '25', label: 'Every 25 mi' },
          { value: '50', label: 'Every 50 mi' },
        ]}
      />

      <div className="spotter-form-submit">
        <GlassButton
          type="submit"
          material="tinted"
          size="md"
          className="w-full bg-[#0d47a1] text-white"
          disabled={loading}
        >
          {loading ? 'Planning…' : planSucceeded ? 'Re-plan' : 'Plan safest route'}
        </GlassButton>
      </div>
    </form>
  )
}