import type { NewsEvent, EventCategory } from './news'
import type { Continent } from './continent'
import type { MapVizMode } from './map'

/** Backend stats from GET /stats (optional). */
export type BackendStats = {
  providerMode?: string
  wsClientCount?: number
  recentCacheSize?: number
  lastPollTime?: string | null
  lastSuccessfulFetchTime?: string | null
  lastBroadcastCount?: number
  totalProcessedSinceStartup?: number
  totalBroadcastSinceStartup?: number
  totalErrorsSinceStartup?: number
} | null

/** Central dashboard state. Event lists are derived via selectors. */
export type DashboardState = {
  /** Full recent events (canonical history, newest first). */
  events: NewsEvent[]
  /** Events visible (always latest real-time data). */
  visibleEvents: NewsEvent[]
  loading: boolean
  error: string | null
  selectedContinent: Continent | null
  selectedCategory: EventCategory | null
  selectedEventId: string | null
  selectedEvent: NewsEvent | null
  mapVizMode: MapVizMode
  backendStatus: 'CONNECTED' | 'DISCONNECTED'
  wsStatus: 'connecting' | 'connected' | 'disconnected'
  backendStats: BackendStats
  mapSize: { width: number; height: number }
  pulseTrigger: number
  newEventIds: Set<string>
  filteredEvents: NewsEvent[]
  feedItems: NewsEvent[]
  mapEvents: NewsEvent[]
  totalCount: number
  filteredCount: number
  feedTruncated: boolean
  mapTruncated: boolean
  latestEventTime: string | null
  /** Event count per continent (from filtered set). */
  continentCounts: Record<Continent, number>
  /** Event count per continent from full visible set (for continent buttons). */
  totalContinentCounts: Record<Continent, number>
  /** Event count per category (from filtered set). */
  categoryCounts: Record<string, number>
  /** When set, map flies to this event (e.g. after clicking feed item). Cleared after fly completes. */
  flyToEventId: string | null
}

export type DashboardActions = {
  setSelectedContinent: (c: Continent | null) => void
  setSelectedCategory: (c: EventCategory | null) => void
  setSelectedEventId: (id: string | null) => void
  selectEvent: (evt: NewsEvent | null) => void
  /** Select event and request map to fly to it (used when clicking a feed item). */
  selectEventFromFeed: (evt: NewsEvent) => void
  clearFlyToEventId: () => void
  setMapVizMode: (mode: MapVizMode) => void
  setMapSize: (size: { width: number; height: number }) => void
}
