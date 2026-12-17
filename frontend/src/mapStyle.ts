const MAPTILER_KEY = import.meta.env.VITE_MAPTILER_KEY as string | undefined

export function getMapStyle(): string {
  if (MAPTILER_KEY) {
    return `https://api.maptiler.com/maps/streets-v2/style.json?key=${MAPTILER_KEY}`
  }
  return 'https://demotiles.maplibre.org/style.json'
}