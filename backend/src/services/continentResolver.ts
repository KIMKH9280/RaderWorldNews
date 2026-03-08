import type { Continent } from '../types.js'

type Bounds = { minLng: number; minLat: number; maxLng: number; maxLat: number }

const CONTINENT_BOUNDS: Record<Continent, Bounds> = {
  America: { minLng: -168, minLat: -55, maxLng: -34, maxLat: 83 },
  Europe: { minLng: -25, minLat: 35, maxLng: 40, maxLat: 72 },
  Asia: { minLng: 60, minLat: 10, maxLng: 150, maxLat: 75 },
  Africa: { minLng: -18, minLat: -35, maxLng: 52, maxLat: 37 },
  Oceania: { minLng: 113, minLat: -50, maxLng: 180, maxLat: -10 },
}

/**
 * Middle East (Iran, Israel, Saudi, Iraq etc.): treat as Asia.
 * Check before Africa so these coords don't fall into Africa.
 */
function isMiddleEast(lat: number, lng: number): boolean {
  return lat >= 10 && lat <= 45 && lng >= 25 && lng <= 65
}

/**
 * Assign continent from coordinates. America is one group (North + South).
 * Middle East (lat 10–45, lng 25–65) → Asia. Then other bounds.
 */
export function assignContinent(lng: number, lat: number): Continent {
  if (isMiddleEast(lat, lng)) return 'Asia'
  for (const [continent, b] of Object.entries(CONTINENT_BOUNDS) as [Continent, Bounds][]) {
    if (lng >= b.minLng && lng <= b.maxLng && lat >= b.minLat && lat <= b.maxLat) {
      return continent
    }
  }
  return 'Europe'
}
