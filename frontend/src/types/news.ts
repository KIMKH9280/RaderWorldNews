import type { Continent } from './continent'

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
  geoConfidence?: 'exact' | 'approximate' | 'continent-fallback'
  relatedLocations?: RelatedLocation[]
}

/** Categories used for filtering. "All" is represented by null. */
export const EVENT_CATEGORIES = [
  'Politics',
  'Economy',
  'Conflict',
  'Disaster',
  'Technology',
] as const
export type EventCategory = (typeof EVENT_CATEGORIES)[number]
