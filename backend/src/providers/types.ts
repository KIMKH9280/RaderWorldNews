import type { NewsEvent } from '../types.js'
import type { NormalizedNewsCandidate } from '../types.js'

/**
 * Mock / direct event provider: returns ready NewsEvents (no pipeline).
 */
export interface INewsEventProvider {
  getInitialEvents(): Promise<NewsEvent[]>
  subscribeToNewEvents(onEvent: (evt: NewsEvent) => void): () => void
}

/**
 * Real provider: returns normalized candidates for the enrichment pipeline.
 */
export interface IRealNewsProvider {
  getCandidates(): Promise<NormalizedNewsCandidate[]>
}
