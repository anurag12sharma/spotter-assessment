import LocationOnIcon from '@mui/icons-material/LocationOn'
import MyLocationIcon from '@mui/icons-material/MyLocation'
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker'
import dayjs, { type Dayjs } from 'dayjs'
import { useCallback, useRef, useState } from 'react'
import { fetchAutosuggest, resolveGeocode } from '../api/client'
import type { AutosuggestItem } from '../types'

export interface TripFormValues {
  origin: AutosuggestItem
  destination: AutosuggestItem
  departure: Dayjs
  loadWeightLb: number
  intervalMi: 10 | 25 | 50
}

interface Props {
  loading: boolean
  onSubmit: (values: TripFormValues) => void
  submitError?: string | null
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

export function TripForm({ loading, onSubmit, submitError }: Props) {
  const [origin, setOrigin] = useState<AutosuggestItem | null>(null)
  const [destination, setDestination] = useState<AutosuggestItem | null>(null)
  const [originInput, setOriginInput] = useState('')
  const [destInput, setDestInput] = useState('')
  const [originOptions, setOriginOptions] = useState<AutosuggestItem[]>([])
  const [destOptions, setDestOptions] = useState<AutosuggestItem[]>([])
  const [originLoading, setOriginLoading] = useState(false)
  const [destLoading, setDestLoading] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const [departure, setDeparture] = useState<Dayjs>(() => dayjs().add(2, 'hour'))
  const [loadWeightLb, setLoadWeightLb] = useState(32000)
  const [intervalMi, setIntervalMi] = useState<10 | 25 | 50>(25)

  const searchOrigin = useCallback(async (q: string) => {
    if (q.trim().length < 2) {
      setOriginOptions([])
      return
    }
    setOriginLoading(true)
    try {
      setOriginOptions(await fetchAutosuggest(q))
    } catch {
      setOriginOptions([])
      setLocalError('Could not reach location search API. Is Django running on port 8000?')
    } finally {
      setOriginLoading(false)
    }
  }, [])

  const searchDest = useCallback(async (q: string) => {
    if (q.trim().length < 2) {
      setDestOptions([])
      return
    }
    setDestLoading(true)
    try {
      setDestOptions(await fetchAutosuggest(q))
    } catch {
      setDestOptions([])
      setLocalError('Could not reach location search API. Is Django running on port 8000?')
    } finally {
      setDestLoading(false)
    }
  }, [])

  const debouncedOrigin = useDebouncedSearch(searchOrigin, 280)
  const debouncedDest = useDebouncedSearch(searchDest, 280)

  const handlePlan = async () => {
    setLocalError(null)
    const oText = originInput.trim()
    const dText = destInput.trim()
    if (oText.length < 2 || dText.length < 2) {
      setLocalError('Enter at least 2 characters for origin and destination')
      return
    }
    try {
      const o = await ensurePlace(origin, originInput)
      const d = await ensurePlace(destination, destInput)
      setOrigin(o)
      setDestination(d)
      onSubmit({ origin: o, destination: d, departure, loadWeightLb, intervalMi })
    } catch (e) {
      setLocalError(e instanceof Error ? e.message : 'Could not resolve locations')
    }
  }

  return (
    <Box>
      <Typography variant="h6" sx={{ fontWeight: 700, mb: 0.5 }}>
        Plan trip
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Search US/Canada addresses. We compare three truck routes with weather-at-ETA risk.
      </Typography>
      {(localError || submitError) && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {localError || submitError}
        </Alert>
      )}
      <Stack spacing={2}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
          <LocationOnIcon color="primary" sx={{ mt: 2 }} />
          <Autocomplete
            sx={{ flex: 1 }}
            fullWidth
            options={originOptions}
            filterOptions={(x) => x}
            loading={originLoading}
            value={origin}
            inputValue={originInput}
            onInputChange={(_, v) => {
              setOriginInput(v)
              debouncedOrigin(v)
            }}
            onChange={(_, v) => {
              setOrigin(v)
              if (v) setOriginInput(v.label)
            }}
            getOptionLabel={(o) => o.label}
            isOptionEqualToValue={(a, b) => a.id === b.id}
            noOptionsText={
              originInput.length >= 2 ? 'No matches — Plan will geocode this text' : 'Type to search'
            }
            renderInput={(params) => (
              <TextField {...params} label="Origin" placeholder="e.g. Dallas, TX" fullWidth />
            )}
          />
        </Stack>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
          <MyLocationIcon color="secondary" sx={{ mt: 2 }} />
          <Autocomplete
            sx={{ flex: 1 }}
            fullWidth
            options={destOptions}
            filterOptions={(x) => x}
            loading={destLoading}
            value={destination}
            inputValue={destInput}
            onInputChange={(_, v) => {
              setDestInput(v)
              debouncedDest(v)
            }}
            onChange={(_, v) => {
              setDestination(v)
              if (v) setDestInput(v.label)
            }}
            getOptionLabel={(o) => o.label}
            isOptionEqualToValue={(a, b) => a.id === b.id}
            noOptionsText={
              destInput.length >= 2 ? 'No matches — Plan will geocode this text' : 'Type to search'
            }
            renderInput={(params) => (
              <TextField {...params} label="Destination" placeholder="e.g. Houston, TX" fullWidth />
            )}
          />
        </Stack>
        <DateTimePicker
          label="Departure"
          value={departure}
          onChange={(v) => v && setDeparture(v)}
          slotProps={{ textField: { fullWidth: true } }}
        />
        <TextField
          label="Load weight (lb)"
          type="number"
          value={loadWeightLb}
          onChange={(e) => setLoadWeightLb(Number(e.target.value))}
          slotProps={{ htmlInput: { min: 0, max: 80000, step: 500 } }}
          fullWidth
        />
        <FormControl fullWidth>
          <InputLabel>Weather checkpoint interval</InputLabel>
          <Select
            value={intervalMi}
            label="Weather checkpoint interval"
            onChange={(e) => setIntervalMi(e.target.value as 10 | 25 | 50)}
          >
            <MenuItem value={10}>Every 10 miles</MenuItem>
            <MenuItem value={25}>Every 25 miles</MenuItem>
            <MenuItem value={50}>Every 50 miles</MenuItem>
          </Select>
        </FormControl>
        <Button
          variant="contained"
          size="large"
          disabled={loading}
          onClick={() => void handlePlan()}
        >
          {loading ? <CircularProgress size={22} color="inherit" /> : 'Plan safest route'}
        </Button>
      </Stack>
    </Box>
  )
}