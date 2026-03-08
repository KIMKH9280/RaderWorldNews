import { useEffect, useState, useRef, useCallback, useMemo } from 'react'
import { fetchEvents, checkHealth, fetchStats, getWebSocketUrl } from '@/services/newsService'
import { useWebSocket } from '@/hooks/useWebSocket'
import {
  getFilteredEvents,
  getFeedItems,
  getMapEvents,
  getSelectedEvent,
  getLatestEventTime,
  getContinentCounts,
  getCategoryCounts,
  trimRecentEvents,
} from '@/services/eventSelectors'
import { LIMITS } from '@/config/limits'
import type { NewsEvent, EventCategory } from '@/types/news'
import type { Continent } from '@/types/continent'
import type { DashboardState, DashboardActions } from '@/types/dashboard'
import { DEFAULT_MAP_VIZ_MODE } from '@/config/limits'

const NEW_EVENT_HIGHLIGHT_MS = 5000
const STATS_POLL_MS = 15_000

export function useDashboardState(
  mapWrapperRef: React.RefObject<HTMLDivElement | null>
): [DashboardState, DashboardActions] {
  const [events, setEvents] = useState<NewsEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedContinent, setSelectedContinent] = useState<Continent | null>(null)
  const [selectedCategory, setSelectedCategory] = useState<EventCategory | null>(null)
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null)
  const [flyToEventId, setFlyToEventId] = useState<string | null>(null)
  const [mapVizMode, setMapVizMode] = useState(DEFAULT_MAP_VIZ_MODE)
  const [backendStatus, setBackendStatus] = useState<'CONNECTED' | 'DISCONNECTED'>('DISCONNECTED')
  const [backendStats, setBackendStats] = useState<DashboardState['backendStats']>(null)
  const [mapSize, setMapSize] = useState({ width: 0, height: 0 })
  const [pulseTrigger, setPulseTrigger] = useState(0)
  const newEventIdsRef = useRef<Set<string>>(new Set())
  const newEventIdsTimeoutRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())
  const pendingBatchRef = useRef<NewsEvent[]>([])
  const batchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  /** Always show latest real-time data (no timeline/playback). */
  const visibleEvents = events

  const flushBatch = useCallback(() => {
    if (pendingBatchRef.current.length === 0) return
    const batch = pendingBatchRef.current
    pendingBatchRef.current = []
    batchTimeoutRef.current = null
    batch.forEach((evt) => {
      newEventIdsRef.current.add(evt.id)
      const t = setTimeout(() => {
        newEventIdsRef.current.delete(evt.id)
        newEventIdsTimeoutRef.current.delete(evt.id)
      }, NEW_EVENT_HIGHLIGHT_MS)
      newEventIdsTimeoutRef.current.set(evt.id, t)
    })
    setEvents((prev) => trimRecentEvents([...batch, ...prev]))
    setPulseTrigger((t) => t + 1)
  }, [])

  const handleNewEvent = useCallback((evt: NewsEvent) => {
    pendingBatchRef.current.push(evt)
    if (batchTimeoutRef.current === null) {
      batchTimeoutRef.current = setTimeout(flushBatch, LIMITS.WS_BATCH_MS)
    }
  }, [flushBatch])

  const { status: wsStatus } = useWebSocket(getWebSocketUrl(), { onMessage: handleNewEvent })

  useEffect(() => {
    let cancelled = false
    async function load() {
      const ok = await checkHealth()
      if (!cancelled) setBackendStatus(ok ? 'CONNECTED' : 'DISCONNECTED')
      try {
        const data = await fetchEvents()
        if (!cancelled) {
          setEvents(trimRecentEvents(data))
          setError(null)
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Failed to load events')
          setEvents([])
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
      if (batchTimeoutRef.current) clearTimeout(batchTimeoutRef.current)
      newEventIdsTimeoutRef.current.forEach((id) => clearTimeout(id))
      newEventIdsTimeoutRef.current.clear()
    }
  }, [])

  useEffect(() => {
    const el = mapWrapperRef.current
    if (!el) return
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (entry) {
        const { width, height } = entry.contentRect
        setMapSize({ width: Math.round(width), height: Math.round(height) })
      }
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [mapWrapperRef])

  const filteredEvents = useMemo(
    () => getFilteredEvents(visibleEvents, selectedContinent, selectedCategory),
    [visibleEvents, selectedContinent, selectedCategory]
  )
  const feedItems = useMemo(() => getFeedItems(filteredEvents), [filteredEvents])
  const mapEvents = useMemo(() => getMapEvents(filteredEvents), [filteredEvents])
  const selectedEvent = useMemo(
    () => getSelectedEvent(visibleEvents, selectedEventId),
    [visibleEvents, selectedEventId]
  )
  const latestEventTime = useMemo(() => getLatestEventTime(visibleEvents), [visibleEvents])
  const continentCounts = useMemo(() => getContinentCounts(filteredEvents), [filteredEvents])
  const totalContinentCounts = useMemo(() => getContinentCounts(visibleEvents), [visibleEvents])
  const categoryCounts = useMemo(() => getCategoryCounts(filteredEvents), [filteredEvents])

  const feedTruncated = filteredEvents.length > LIMITS.MAX_FEED_ITEMS
  const mapTruncated = filteredEvents.length > LIMITS.MAX_RENDERED_POINTS

  useEffect(() => {
    let cancelled = false
    async function poll() {
      try {
        const stats = await fetchStats()
        if (!cancelled) setBackendStats(stats)
      } catch {
        if (!cancelled) setBackendStats(null)
      }
    }
    poll()
    const id = setInterval(poll, STATS_POLL_MS)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [])

  const selectEvent = useCallback((evt: NewsEvent | null) => {
    if (evt == null) {
      setSelectedEventId(null)
      return
    }
    setSelectedEventId((prev) => (prev === evt.id ? null : evt.id))
  }, [])

  const selectEventFromFeed = useCallback((evt: NewsEvent) => {
    if (selectedEventId === evt.id) {
      setSelectedEventId(null)
    } else {
      setSelectedEventId(evt.id)
      setFlyToEventId(evt.id)
    }
  }, [selectedEventId])

  const clearFlyToEventId = useCallback(() => {
    setFlyToEventId(null)
  }, [])

  const state: DashboardState = {
    events,
    visibleEvents,
    loading,
    error,
    selectedContinent,
    selectedCategory,
    selectedEventId,
    selectedEvent,
    mapVizMode,
    backendStatus,
    wsStatus,
    backendStats,
    mapSize,
    pulseTrigger,
    newEventIds: newEventIdsRef.current,
    filteredEvents,
    feedItems,
    mapEvents,
    totalCount: events.length,
    filteredCount: filteredEvents.length,
    feedTruncated,
    mapTruncated,
    latestEventTime,
    continentCounts,
    totalContinentCounts,
    categoryCounts,
    flyToEventId,
  }

  const actions: DashboardActions = {
    setSelectedContinent,
    setSelectedCategory,
    setSelectedEventId,
    selectEvent,
    selectEventFromFeed,
    clearFlyToEventId,
    setMapVizMode,
    setMapSize,
  }

  return [state, actions]
}
