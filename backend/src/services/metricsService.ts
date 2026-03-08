/**
 * Lightweight in-memory metrics for health/stats endpoints.
 * Tracks operational counts and last activity timestamps.
 */

export type MetricsSnapshot = {
  providerMode: string
  wsClientCount: number
  recentCacheSize: number
  lastPollTime: string | null
  lastSuccessfulFetchTime: string | null
  lastBroadcastCount: number
  totalProcessedSinceStartup: number
  totalBroadcastSinceStartup: number
  totalErrorsSinceStartup: number
}

let wsClientCount = 0
let lastPollTime: Date | null = null
let lastSuccessfulFetchTime: Date | null = null
let lastBroadcastCount = 0
let totalProcessedSinceStartup = 0
let totalBroadcastSinceStartup = 0
let totalErrorsSinceStartup = 0
let providerMode = 'unknown'

export function setProviderMode(mode: string): void {
  providerMode = mode
}

export function recordPoll(): void {
  lastPollTime = new Date()
}

export function recordFetchSuccess(processedCount: number): void {
  lastSuccessfulFetchTime = new Date()
  totalProcessedSinceStartup += processedCount
}

export function recordBroadcast(count: number): void {
  lastBroadcastCount = count
  totalBroadcastSinceStartup += count
}

export function recordError(): void {
  totalErrorsSinceStartup += 1
}

export function setWsClientCount(count: number): void {
  wsClientCount = count
}

function safeIso(date: Date | null): string | null {
  if (date == null) return null
  try {
    const t = date instanceof Date ? date.getTime() : Number(date)
    return Number.isFinite(t) ? new Date(t).toISOString() : null
  } catch {
    return null
  }
}

export function getMetrics(recentCacheSize: number): MetricsSnapshot {
  const size = typeof recentCacheSize === 'number' && Number.isFinite(recentCacheSize) ? recentCacheSize : 0
  return {
    providerMode: typeof providerMode === 'string' ? providerMode : 'unknown',
    wsClientCount: typeof wsClientCount === 'number' && Number.isFinite(wsClientCount) ? wsClientCount : 0,
    recentCacheSize: size,
    lastPollTime: safeIso(lastPollTime),
    lastSuccessfulFetchTime: safeIso(lastSuccessfulFetchTime),
    lastBroadcastCount: typeof lastBroadcastCount === 'number' && Number.isFinite(lastBroadcastCount) ? lastBroadcastCount : 0,
    totalProcessedSinceStartup: typeof totalProcessedSinceStartup === 'number' && Number.isFinite(totalProcessedSinceStartup) ? totalProcessedSinceStartup : 0,
    totalBroadcastSinceStartup: typeof totalBroadcastSinceStartup === 'number' && Number.isFinite(totalBroadcastSinceStartup) ? totalBroadcastSinceStartup : 0,
    totalErrorsSinceStartup: typeof totalErrorsSinceStartup === 'number' && Number.isFinite(totalErrorsSinceStartup) ? totalErrorsSinceStartup : 0,
  }
}
