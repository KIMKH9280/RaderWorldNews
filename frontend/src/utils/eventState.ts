import type { NewsEvent } from '@/types/news'

/** Operational priority derived from category. */
export type EventPriority = 'Low' | 'Medium' | 'High'

const HIGH_PRIORITY = new Set<string>(['Conflict', 'Disaster'])
const MEDIUM_PRIORITY = new Set<string>(['Politics', 'Economy'])

export function getEventPriority(evt: NewsEvent): EventPriority {
  if (HIGH_PRIORITY.has(evt.category)) return 'High'
  if (MEDIUM_PRIORITY.has(evt.category)) return 'Medium'
  return 'Low'
}

/** Categories treated as higher priority for visual emphasis (legacy/alias). */
const IMPORTANT_CATEGORIES = new Set<string>(['Conflict', 'Disaster'])

export function isEventImportant(evt: NewsEvent): boolean {
  return IMPORTANT_CATEGORIES.has(evt.category)
}

/**
 * Event is "aged" when it falls in the older portion of the list (newest-first).
 * index 0 = newest; higher index = older.
 */
export function isEventAged(events: NewsEvent[], index: number): boolean {
  if (events.length <= 8) return false
  const threshold = Math.floor(events.length * 0.55)
  return index >= threshold
}
