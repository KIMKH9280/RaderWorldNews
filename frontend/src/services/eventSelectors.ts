import type { NewsEvent, EventCategory } from '@/types/news'
import type { Continent } from '@/types/continent'
import { CONTINENTS } from '@/types/continent'
import { EVENT_CATEGORIES } from '@/types/news'
import { LIMITS } from '@/config/limits'

/**
 * Pure selectors for derived event state. Keeps dashboard logic testable and avoids duplication.
 */

function parseTime(iso: string): number {
  const ms = new Date(iso).getTime()
  return Number.isFinite(ms) ? ms : 0
}

export function getFilteredEvents(
  events: NewsEvent[],
  selectedContinent: Continent | null,
  selectedCategory: EventCategory | null
): NewsEvent[] {
  return events.filter((e) => {
    if (selectedContinent !== null && e.continent !== selectedContinent) return false
    if (selectedCategory !== null && e.category !== selectedCategory) return false
    return true
  })
}

/** Feed subset: filtered events capped for rendering. */
export function getFeedItems(filteredEvents: NewsEvent[]): NewsEvent[] {
  return filteredEvents.slice(0, LIMITS.MAX_FEED_ITEMS)
}

/** Map subset: filtered events capped for map points. */
export function getMapEvents(filteredEvents: NewsEvent[]): NewsEvent[] {
  return filteredEvents.slice(0, LIMITS.MAX_RENDERED_POINTS)
}

export function getSelectedEvent(events: NewsEvent[], selectedEventId: string | null): NewsEvent | null {
  if (!selectedEventId) return null
  return events.find((e) => e.id === selectedEventId) ?? null
}

export function getLatestEventTime(events: NewsEvent[]): string | null {
  return events.length > 0 ? events[0].time : null
}

/** Trim events array to max size (keep newest). */
export function trimRecentEvents(events: NewsEvent[]): NewsEvent[] {
  if (events.length <= LIMITS.MAX_RECENT_EVENTS) return events
  return events.slice(0, LIMITS.MAX_RECENT_EVENTS)
}

/** Count events per continent (for situational awareness). */
export function getContinentCounts(events: NewsEvent[]): Record<Continent, number> {
  const counts = Object.fromEntries(CONTINENTS.map((c) => [c, 0])) as Record<Continent, number>
  for (const e of events) {
    if (CONTINENTS.includes(e.continent as Continent)) counts[e.continent as Continent] += 1
  }
  return counts
}

/** Count events per category (for situational awareness). */
export function getCategoryCounts(events: NewsEvent[]): Record<string, number> {
  const counts = Object.fromEntries(EVENT_CATEGORIES.map((c) => [c, 0])) as Record<string, number>
  for (const e of events) {
    if (e.category in counts) counts[e.category] += 1
    else counts[e.category] = (counts[e.category] ?? 0) + 1
  }
  return counts
}

const ONE_HOUR_MS = 60 * 60 * 1000

/** Events within the last hour before asOfIso (for hotspot / aggregation panels). */
export function getEventsInLastHour(events: NewsEvent[], asOfIso: string): NewsEvent[] {
  const endMs = parseTime(asOfIso)
  const startMs = endMs - ONE_HOUR_MS
  return events.filter((e) => {
    const t = parseTime(e.time)
    return t >= startMs && t <= endMs
  })
}

export type HotspotSummary = {
  byContinent: { name: string; count: number }[]
  byCategory: { name: string; count: number }[]
  total: number
}

/** Ranked summaries for hotspot panel (last 1h window). */
export function getHotspotSummaries(events: NewsEvent[]): HotspotSummary {
  const byContinentCounts = getContinentCounts(events)
  const byContinent: { name: string; count: number }[] = CONTINENTS.filter((c) => byContinentCounts[c] > 0)
    .map((c) => ({ name: c, count: byContinentCounts[c] }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)

  const byCategoryCounts = getCategoryCounts(events)
  const byCategory: { name: string; count: number }[] = Object.entries(byCategoryCounts)
    .filter(([, n]) => n > 0)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)

  return {
    byContinent,
    byCategory,
    total: events.length,
  }
}
