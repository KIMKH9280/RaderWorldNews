import type { NewsEvent } from '../types.js'

const TITLE_NORMALIZE_REGEX = /\s+/g

function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(TITLE_NORMALIZE_REGEX, ' ')
    .trim()
    .slice(0, 200)
}

/**
 * Fingerprint for dedup: source + normalized title.
 * Same source + very similar title within a time window = duplicate.
 */
function fingerprint(evt: NewsEvent): string {
  const src = (evt.source || '').toLowerCase().trim()
  const title = normalizeTitle(evt.title)
  return `${src}|${title}`
}

export type DedupState = Set<string>

export function createDedupState(): DedupState {
  return new Set<string>()
}

/**
 * Filter events to only those not seen before. Mutates seen set with new fingerprints.
 */
export function deduplicate(events: NewsEvent[], seen: DedupState): NewsEvent[] {
  const out: NewsEvent[] = []
  for (const evt of events) {
    const fp = fingerprint(evt)
    if (seen.has(fp)) continue
    seen.add(fp)
    out.push(evt)
  }
  return out
}

/**
 * Cap the size of the seen set to avoid unbounded growth (keep most recent by re-building from recent events).
 */
export function trimDedupState(seen: DedupState, recentEvents: NewsEvent[], maxSize: number): void {
  if (seen.size <= maxSize) return
  seen.clear()
  const toKeep = recentEvents.slice(-maxSize)
  for (const evt of toKeep) {
    seen.add(fingerprint(evt))
  }
}
