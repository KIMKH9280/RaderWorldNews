import type { NewsEvent, NormalizedNewsCandidate } from '../types.js'
import { resolveLocation, extractRelatedCountries } from './locationResolver.js'
import { assignContinent } from './continentResolver.js'
import { mapCategory } from './categoryMapper.js'
import { deduplicate, type DedupState } from './dedupService.js'

let eventIdCounter = 0

function nextId(): string {
  return `evt-${Date.now()}-${++eventIdCounter}`
}

/**
 * Enrich one candidate into a NewsEvent (with id). Does not dedupe.
 * relatedLocations: only when extractRelatedCountries returns 2+ items; otherwise [].
 */
export function enrichCandidate(candidate: NormalizedNewsCandidate, continentIndexHint: number = 0): NewsEvent {
  const resolved = resolveLocation(candidate, continentIndexHint)
  const continent = assignContinent(resolved.lng, resolved.lat)
  const category = mapCategory(candidate)
  const extracted = extractRelatedCountries(candidate.title || '', candidate.description)
  const relatedLocations = extracted.length >= 2 ? extracted : []
  return {
    id: nextId(),
    title: candidate.title,
    source: candidate.source,
    lat: resolved.lat,
    lng: resolved.lng,
    time: candidate.publishedAt,
    category,
    continent,
    summary: candidate.description,
    url: candidate.url,
    locationName: resolved.locationName,
    geoConfidence: resolved.geoConfidence,
    relatedLocations,
  }
}

/**
 * Run full pipeline: enrich all candidates, then deduplicate. Returns only new events and updates seen set.
 */
export function runPipeline(
  candidates: NormalizedNewsCandidate[],
  seen: DedupState
): NewsEvent[] {
  const enriched: NewsEvent[] = []
  for (let i = 0; i < candidates.length; i++) {
    enriched.push(enrichCandidate(candidates[i], i))
  }
  return deduplicate(enriched, seen)
}
