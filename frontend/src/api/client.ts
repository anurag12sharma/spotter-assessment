import axios from 'axios'
import type { AutosuggestItem, PlanTripResponse } from '../types'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  timeout: 180000,
})

export async function fetchAutosuggest(
  q: string,
  at?: { lat: number; lng: number },
): Promise<AutosuggestItem[]> {
  const { data } = await api.get<{ items: AutosuggestItem[] }>('/geocode/autosuggest', {
    params: {
      q,
      at: at ? `${at.lat},${at.lng}` : undefined,
    },
  })
  return data.items ?? []
}

export async function resolveGeocode(q: string): Promise<AutosuggestItem> {
  const { data } = await api.get<AutosuggestItem>('/geocode/resolve', { params: { q } })
  return data
}

export interface PlanTripRequest {
  origin: { label?: string; lat?: number; lng?: number }
  destination: { label?: string; lat?: number; lng?: number }
  departure_at: string
  load_weight_lb: number
  checkpoint_interval_mi: 10 | 25 | 50
  include_heatmap?: boolean
}

export async function planTrip(body: PlanTripRequest): Promise<PlanTripResponse> {
  const { data } = await api.post<PlanTripResponse>('/trips/plan', body)
  return data
}