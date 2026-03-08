import type { NewsEvent } from '@/types/news'
import type { BackendStats } from '@/types/dashboard'

const API_BASE = '/api'

/** Response from GET /event-summary */
export type EventSummaryResponse = {
  summary: string
  fromCache: boolean
  error?: string
}

export async function getEventSummary(eventId: string): Promise<EventSummaryResponse> {
  const res = await fetch(`${API_BASE}/event-summary?eventId=${encodeURIComponent(eventId)}`)
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error(data.error ?? 'Failed to load summary')
  }
  return res.json()
}

/** Response from POST /translate */
export type TranslationResponse = {
  translatedTitle: string
  translatedSummary: string
  detectedLanguage?: string
  translationStatus: 'success' | 'error'
  errorMessage?: string
}

/** Response from POST /translate-text */
export type TranslateTextResponse = {
  translatedText: string
  translationStatus: 'success' | 'error'
  errorMessage?: string
}

export async function translateText(text: string): Promise<TranslateTextResponse> {
  let res: Response
  try {
    res = await fetch(`${API_BASE}/translate-text`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    })
  } catch (e) {
    throw new Error('백엔드에 연결할 수 없습니다. 서버가 실행 중인지 확인하세요.')
  }
  const data = (await res.json()) as TranslateTextResponse & { errorMessage?: string }
  if (!res.ok) throw new Error(data.errorMessage ?? 'Translation failed')
  return data
}

export function getWebSocketUrl(): string {
  if (typeof window === 'undefined') return 'ws://localhost:3000'
  if (import.meta.env.DEV && window.location.port === '5173') return 'ws://localhost:3000'
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${window.location.host}`
}

export async function fetchEvents(): Promise<NewsEvent[]> {
  const res = await fetch(`${API_BASE}/events`)
  if (!res.ok) throw new Error('Failed to fetch events')
  return res.json()
}

export async function checkHealth(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/health`)
    return res.ok
  } catch {
    return false
  }
}

/** GET /api/stats — no query params (timeline params like startTime/endTime/timeWindow removed). */
export async function fetchStats(): Promise<BackendStats | null> {
  try {
    const res = await fetch(`${API_BASE}/stats`)
    if (!res.ok) return null
    return (await res.json()) as BackendStats
  } catch {
    return null
  }
}

export async function translateEvent(
  eventId: string,
  title: string,
  summary?: string
): Promise<TranslationResponse> {
  let res: Response
  try {
    res = await fetch(`${API_BASE}/translate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventId, title, summary: summary ?? '' }),
    })
  } catch (e) {
    throw new Error('백엔드에 연결할 수 없습니다. 서버가 실행 중인지 확인하세요.')
  }
  let data: TranslationResponse & { errorMessage?: string }
  try {
    data = await res.json()
  } catch {
    throw new Error('번역 응답을 읽을 수 없습니다.')
  }
  if (!res.ok) {
    throw new Error(data.errorMessage ?? 'Translation failed')
  }
  return data as TranslationResponse
}
