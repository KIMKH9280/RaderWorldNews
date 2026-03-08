export type Continent = 'America' | 'Europe' | 'Asia' | 'Africa' | 'Oceania'

export type GeoConfidence = 'exact' | 'approximate' | 'continent-fallback'

export type RelatedLocation = {
  name: string
  countryCode?: string
  lat: number
  lng: number
}

export type NewsEvent = {
  id: string
  title: string
  source: string
  lat: number
  lng: number
  time: string
  category: string
  continent: Continent
  summary?: string
  url?: string
  locationName?: string
  geoConfidence?: GeoConfidence
  relatedLocations?: RelatedLocation[]
}

/**
 * Internal candidate after provider normalization, before enrichment.
 */
export type NormalizedNewsCandidate = {
  title: string
  source: string
  url?: string
  publishedAt: string
  description?: string
  locationHint?: string
  lat?: number
  lng?: number
}
