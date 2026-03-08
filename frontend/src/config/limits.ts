import type { MapVizMode } from '@/types/map'

/**
 * Frontend limits for performance. Tune for large event volume.
 * These are constants; for env-based config you could read from a runtime config endpoint.
 */
export const LIMITS = {
  /** Max recent events kept in client state (trim when exceeding). */
  MAX_RECENT_EVENTS: 1000,
  /** Max items rendered in the feed (scrollable list). */
  MAX_FEED_ITEMS: 200,
  /** Max points rendered on the map. */
  MAX_RENDERED_POINTS: 500,
  /** Batch WebSocket updates into state every N ms to reduce rerenders. */
  WS_BATCH_MS: 150,
} as const

/** Default map visualization mode. Change to 'clusters' or 'heatmap' for a different startup mode. */
export const DEFAULT_MAP_VIZ_MODE: MapVizMode = 'points'
