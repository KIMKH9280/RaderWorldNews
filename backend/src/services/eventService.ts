import type { NewsEvent, NormalizedNewsCandidate } from '../types.js'
import type { INewsEventProvider, IRealNewsProvider } from '../providers/types.js'
import { config, isRealProvider } from '../config.js'
import { gdeltNewsProvider } from '../providers/gdeltNewsProvider.js'
import { createNewsApiProvider } from '../providers/newsApiProvider.js'
import { runPipeline } from './ingestionPipeline.js'
import { createDedupState, trimDedupState, type DedupState } from './dedupService.js'
import { logger } from './logger.js'
import {
  setProviderMode,
  recordPoll,
  recordFetchSuccess,
  recordBroadcast,
  recordError,
} from './metricsService.js'

let mockProvider: INewsEventProvider | null = null
let realProvider: IRealNewsProvider | null = null
let newsApiProvider: IRealNewsProvider | null = null
let broadcastFn: ((evt: NewsEvent) => void) | null = null
let recentCache: NewsEvent[] = []
let dedupState: DedupState = createDedupState()
let pollTimer: ReturnType<typeof setInterval> | null = null

function trimCache(): void {
  if (recentCache.length <= config.maxRecentEvents) return
  const before = recentCache.length
  recentCache = recentCache.slice(-config.maxRecentEvents)
  trimDedupState(dedupState, recentCache, config.maxRecentEvents)
  if (before !== recentCache.length) {
    logger.info('eventService', 'cache trimmed', { cacheSize: recentCache.length })
  }
}

function trimByRetention(): void {
  if (config.eventRetentionMs <= 0) return
  const cutoff = Date.now() - config.eventRetentionMs
  const before = recentCache.length
  recentCache = recentCache.filter((e) => {
    try {
      return new Date(e.time).getTime() >= cutoff
    } catch {
      return true
    }
  })
  if (before !== recentCache.length) {
    trimDedupState(dedupState, recentCache, config.maxRecentEvents)
    logger.info('eventService', 'retention trim', { cacheSize: recentCache.length })
  }
}

function mergeAndDedupByUrl(
  gdelt: NormalizedNewsCandidate[],
  newsApi: NormalizedNewsCandidate[]
): NormalizedNewsCandidate[] {
  const seen = new Set<string>()
  const out: NormalizedNewsCandidate[] = []
  for (const c of [...gdelt, ...newsApi]) {
    const u = c.url?.trim()
    if (u && seen.has(u)) continue
    if (u) seen.add(u)
    out.push(c)
  }
  return out
}

async function poll(): Promise<void> {
  if (!realProvider) return
  recordPoll()
  try {
    const promises: Promise<NormalizedNewsCandidate[]>[] = [realProvider.getCandidates()]
    if (newsApiProvider) promises.push(newsApiProvider.getCandidates())
    const results = await Promise.all(promises)
    const candidates = results.length > 1
      ? mergeAndDedupByUrl(results[0], results[1])
      : results[0]
    const normalizedCount = candidates.length
    const newEvents = runPipeline(candidates, dedupState)
    const deduplicatedCount = newEvents.length
    for (const evt of newEvents) {
      recentCache.push(evt)
      broadcastFn?.(evt)
    }
    recordFetchSuccess(normalizedCount)
    if (broadcastFn) recordBroadcast(newEvents.length)
    trimCache()
    trimByRetention()
    logger.info('eventService', 'poll cycle', {
      providers: newsApiProvider ? 'gdelt+newsapi' : 'gdelt',
      fetchedCount: normalizedCount,
      normalizedCount,
      deduplicatedCount,
      broadcastCount: newEvents.length,
      cacheSize: recentCache.length,
    })
  } catch (e) {
    recordError()
    const message = e instanceof Error ? e.message : String(e)
    logger.error('eventService', 'poll error', { error: message })
  }
}

function startPolling(): void {
  if (pollTimer) return
  const ms = Math.max(30_000, config.pollIntervalMs)
  pollTimer = setInterval(poll, ms)
  poll().catch(() => {})
  logger.info('eventService', 'polling started', {
    providers: newsApiProvider ? 'gdelt+newsapi' : 'gdelt',
    pollIntervalMs: ms,
  })
}

function stopPolling(): void {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}

/**
 * Initialize event service from config. Call once at startup.
 */
export function initEventService(provider: INewsEventProvider | IRealNewsProvider): void {
  stopPolling()
  setProviderMode(config.newsProvider)
  if (config.newsProvider === 'mock') {
    mockProvider = provider as INewsEventProvider
    realProvider = null
    newsApiProvider = null
    recentCache = []
    dedupState = createDedupState()
    return
  }
  realProvider = gdeltNewsProvider
  newsApiProvider = config.newsApiKey ? createNewsApiProvider(config.newsApiKey) : null
  mockProvider = null
  recentCache = []
  dedupState = createDedupState()
  startPolling()
}

/** Current cache size for metrics. */
export function getRecentCacheSize(): number {
  return recentCache.length
}

/**
 * Register broadcast for real provider (called from WebSocket attach).
 */
export function registerBroadcast(fn: (evt: NewsEvent) => void): void {
  broadcastFn = fn
}

export async function getInitialEvents(): Promise<NewsEvent[]> {
  if (mockProvider) return mockProvider.getInitialEvents()
  return [...recentCache]
}

export function subscribeToNewEvents(onEvent: (evt: NewsEvent) => void): () => void {
  if (mockProvider) return mockProvider.subscribeToNewEvents(onEvent)
  return () => {}
}
