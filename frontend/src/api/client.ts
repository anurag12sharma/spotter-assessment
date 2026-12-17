import axios from 'axios'
import type { AutosuggestItem, PlanTripResponse } from '../types'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  timeout: 120000,
})

export async function fetchAutosuggest(q: string): Promise<AutosuggestItem[]> {
  const { data } = await api.get<{ items: AutosuggestItem[] }>('/geocode/autosuggest', {
    params: { q },
  })
  return data.items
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