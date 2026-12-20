import { useEffect, useState } from 'react'

/** Phones / narrow viewports: cheaper glass, map, and animations. */
export function detectSpotterLiteMode(): boolean {
  if (typeof window === 'undefined') return false
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true
  if (window.matchMedia('(max-width: 1023px)').matches) return true
  if (window.matchMedia('(hover: none) and (pointer: coarse)').matches) return true
  const nav = navigator as Navigator & { connection?: { saveData?: boolean } }
  if (nav.connection?.saveData) return true
  return false
}

export function useSpotterLiteMode(): boolean {
  const [lite, setLite] = useState(detectSpotterLiteMode)

  useEffect(() => {
    const queries = [
      '(prefers-reduced-motion: reduce)',
      '(max-width: 1023px)',
      '(hover: none) and (pointer: coarse)',
    ].map((q) => window.matchMedia(q))

    const refresh = () => setLite(detectSpotterLiteMode())
    queries.forEach((mq) => mq.addEventListener('change', refresh))
    const conn = (navigator as Navigator & { connection?: EventTarget }).connection
    conn?.addEventListener?.('change', refresh)

    return () => {
      queries.forEach((mq) => mq.removeEventListener('change', refresh))
      conn?.removeEventListener?.('change', refresh)
    }
  }, [])

  return lite
}

/** Liquid glass `live` refraction — desktop only unless explicitly forced off. */
export function spotterGlassLive(lite: boolean, desktop = true): boolean {
  return desktop && !lite
}