import type { NewsEvent, Continent, RelatedLocation } from '../types.js'
import type { INewsEventProvider } from './types.js'

const CONTINENTS: Continent[] = ['America', 'Europe', 'Asia', 'Africa', 'Oceania']

/** Fixed related locations for mock (capitals / regions). Used to build relationship lines. */
const RELATED_POOL: RelatedLocation[] = [
  { name: 'Washington', countryCode: 'US', lat: 38.9, lng: -77.0 },
  { name: 'Brussels', countryCode: 'BE', lat: 50.85, lng: 4.35 },
  { name: 'Tokyo', countryCode: 'JP', lat: 35.68, lng: 139.69 },
  { name: 'Beijing', countryCode: 'CN', lat: 39.9, lng: 116.4 },
  { name: 'London', countryCode: 'GB', lat: 51.5, lng: -0.12 },
  { name: 'Berlin', countryCode: 'DE', lat: 52.52, lng: 13.4 },
  { name: 'Cairo', countryCode: 'EG', lat: 30.04, lng: 31.24 },
  { name: 'Sydney', countryCode: 'AU', lat: -33.87, lng: 151.21 },
  { name: 'Moscow', countryCode: 'RU', lat: 55.75, lng: 37.62 },
  { name: 'New Delhi', countryCode: 'IN', lat: 28.61, lng: 77.21 },
]

const TITLES = [
  'Central bank announces policy update',
  'Markets rally on economic data',
  'Climate summit reaches agreement',
  'Tech giant reports earnings',
  'Regional conflict tensions rise',
  'Infrastructure bill passes vote',
  'Energy prices hit new high',
  'Health ministry updates guidelines',
  'Trade deal negotiations continue',
  'Natural disaster response underway',
]
const SOURCES = ['Reuters', 'AFP', 'AP', 'BBC', 'Bloomberg', 'CNN', 'Euronews', 'Guardian']
const CATEGORIES = ['Politics', 'Economy', 'Conflict', 'Disaster', 'Technology']
const SUMMARIES = [
  'Developing story with regional implications.',
  'Officials are monitoring the situation closely.',
  'Further updates expected throughout the day.',
]

const CONTINENT_CENTERS: [Continent, number, number][] = [
  ['America', -95, 40],
  ['Europe', 15, 52],
  ['Asia', 100, 35],
  ['Africa', 20, 0],
  ['Oceania', 135, -25],
]

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

function pickRelated(continent: Continent, count: number): RelatedLocation[] {
  const shuffled = [...RELATED_POOL].sort(() => Math.random() - 0.5)
  const chosen: RelatedLocation[] = []
  for (const loc of shuffled) {
    if (chosen.length >= count) break
    chosen.push(loc)
  }
  return chosen.slice(0, count)
}

function generateOne(id: string): NewsEvent {
  const [continent, lng, lat] = pick(CONTINENT_CENTERS)
  const jitterLng = (Math.random() - 0.5) * 40
  const jitterLat = (Math.random() - 0.5) * 30
  const relatedCount = 1 + Math.floor(Math.random() * 3)
  return {
    id,
    title: pick(TITLES),
    source: pick(SOURCES),
    lat: lat + jitterLat,
    lng: lng + jitterLng,
    time: new Date().toISOString(),
    category: pick(CATEGORIES),
    continent,
    summary: pick(SUMMARIES),
    relatedLocations: pickRelated(continent, relatedCount),
  }
}

const INITIAL_IDS = [
  'evt-1', 'evt-2', 'evt-3', 'evt-4', 'evt-5',
  'evt-6', 'evt-7', 'evt-8', 'evt-9', 'evt-10',
]

const INITIAL_EVENTS: NewsEvent[] = INITIAL_IDS.map((id) => generateOne(id))

let streamIdCounter = 100
const STREAM_INTERVAL_MS = 4000

export const mockNewsProvider: INewsEventProvider = {
  async getInitialEvents(): Promise<NewsEvent[]> {
    return [...INITIAL_EVENTS]
  },

  subscribeToNewEvents(onEvent: (evt: NewsEvent) => void): () => void {
    const interval = setInterval(() => {
      const evt = generateOne(`ws-evt-${++streamIdCounter}`)
      onEvent(evt)
    }, STREAM_INTERVAL_MS)
    return () => clearInterval(interval)
  },
}
