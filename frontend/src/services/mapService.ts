import { getBoundsForContinent } from '@/data/continentBounds'

/**
 * Map-related helpers. Central place for future map logic (e.g. clustering, projection).
 */
export { getBoundsForContinent }

export function fitBoundsOptions(): { padding: number; maxZoom: number; duration: number } {
  return { padding: 40, maxZoom: 8, duration: 800 }
}

/** Options for flying to an event location (avoids over-aggressive zoom). */
export function getFlyToOptions(center: { lng: number; lat: number }): {
  center: [number, number]
  zoom: number
  duration: number
} {
  return {
    center: [center.lng, center.lat],
    zoom: 6,
    duration: 900,
  }
}
