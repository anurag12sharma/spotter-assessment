import LocationOnIcon from '@mui/icons-material/LocationOn'
import MyLocationIcon from '@mui/icons-material/MyLocation'
import {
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
import { useEffect, useMemo, useState } from 'react'
import { fetchAutosuggest } from '../api/client'
import type { AutosuggestItem } from '../types'

export interface TripFormValues {
  origin: AutosuggestItem | null
  destination: AutosuggestItem | null
  departure: Dayjs
  loadWeightLb: number
  intervalMi: 10 | 25 | 50
}

interface Props {
  loading: boolean
  onSubmit: (values: TripFormValues) => void
}

export function TripForm({ loading, onSubmit }: Props) {
  const [origin, setOrigin] = useState<AutosuggestItem | null>(null)
  const [destination, setDestination] = useState<AutosuggestItem | null>(null)
  const [originInput, setOriginInput] = useState('Chicago, IL')
  const [destInput, setDestInput] = useState('Indianapolis, IN')
  const [originOptions, setOriginOptions] = useState<AutosuggestItem[]>([])
  const [destOptions, setDestOptions] = useState<AutosuggestItem[]>([])
  const [departure, setDeparture] = useState<Dayjs>(() => dayjs().add(2, 'hour'))
  const [loadWeightLb, setLoadWeightLb] = useState(32000)
  const [intervalMi, setIntervalMi] = useState<10 | 25 | 50>(25)

  useEffect(() => {
    const defaults: AutosuggestItem[] = [
      { id: 'chi', label: 'Chicago, IL', lat: 41.8781, lng: -87.6298 },
      { id: 'indy', label: 'Indianapolis, IN', lat: 39.7684, lng: -86.1581 },
    ]
    setOrigin(defaults[0])
    setDestination(defaults[1])
    setOriginOptions([defaults[0]])
    setDestOptions([defaults[1]])
  }, [])

  const canSubmit = useMemo(
    () => Boolean(origin && destination && loadWeightLb >= 0),
    [origin, destination, loadWeightLb],
  )

  const search = async (q: string, which: 'origin' | 'dest') => {
    if (q.trim().length < 2) return
    const items = await fetchAutosuggest(q)
    if (which === 'origin') setOriginOptions(items)
    else setDestOptions(items)
  }

  return (
    <Box>
      <Typography variant="h5" gutterBottom>
        Weather-aware truck routing
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Compare three truck routes with checkpoint weather risk, load rules, and corridor forecast.
      </Typography>
      <Stack spacing={2}>
        <Autocomplete
          options={originOptions}
          getOptionLabel={(o) => o.label}
          inputValue={originInput}
          onInputChange={(_, v) => {
            setOriginInput(v)
            void search(v, 'origin')
          }}
          onChange={(_, v) => setOrigin(v)}
          renderInput={(params) => (
            <TextField
              {...params}
              label="Origin"
              slotProps={{
                input: {
                  startAdornment: <LocationOnIcon color="primary" sx={{ mr: 1 }} />,
                },
              }}
            />
          )}
        />
        <Autocomplete
          options={destOptions}
          getOptionLabel={(o) => o.label}
          inputValue={destInput}
          onInputChange={(_, v) => {
            setDestInput(v)
            void search(v, 'dest')
          }}
          onChange={(_, v) => setDestination(v)}
          renderInput={(params) => (
            <TextField
              {...params}
              label="Destination"
              slotProps={{
                input: {
                  startAdornment: <MyLocationIcon color="secondary" sx={{ mr: 1 }} />,
                },
              }}
            />
          )}
        />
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
          disabled={!canSubmit || loading}
          onClick={() =>
            origin &&
            destination &&
            onSubmit({ origin, destination, departure, loadWeightLb, intervalMi })
          }
        >
          {loading ? <CircularProgress size={22} color="inherit" /> : 'Plan safest route'}
        </Button>
      </Stack>
    </Box>
  )
}