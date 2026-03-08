/**
 * Operational summary generation from a selected event + related news items.
 * Uses optional OpenAI; falls back to event description when not configured or on failure.
 */
import type { NewsEvent } from '../types.js'
import { config } from '../config.js'
import { logger } from './logger.js'

const CACHE_TTL_MS = 60 * 60 * 1000 // 1 hour
const MAX_RELATED = 3
const TIME_WINDOW_MS = 24 * 60 * 60 * 1000 // 24h

type CacheEntry = { summary: string; cachedAt: number }
const cache = new Map<string, CacheEntry>()

function tokenize(s: string): Set<string> {
  const words = s
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1)
  return new Set(words)
}

function wordOverlap(a: string, b: string): number {
  const setA = tokenize(a)
  const setB = tokenize(b)
  let overlap = 0
  for (const w of setA) {
    if (setB.has(w)) overlap++
  }
  const union = new Set([...setA, ...setB]).size
  return union === 0 ? 0 : overlap / union
}

function parseTime(iso: string): number {
  try {
    return new Date(iso).getTime()
  } catch {
    return 0
  }
}

/**
 * Select 1–3 related events by same category, continent, time window, and title overlap.
 */
export function findRelatedEvents(
  event: NewsEvent,
  allEvents: NewsEvent[],
  maxCount: number = MAX_RELATED
): NewsEvent[] {
  const eventTime = parseTime(event.time)
  const scored = allEvents
    .filter((e) => e.id !== event.id)
    .map((e) => {
      let score = 0
      if (e.category === event.category) score += 1
      if (e.continent === event.continent) score += 1
      const t = parseTime(e.time)
      if (Math.abs(t - eventTime) <= TIME_WINDOW_MS) score += 0.5
      score += 0.5 * wordOverlap(event.title, e.title)
      if (e.summary && event.summary) score += 0.3 * wordOverlap(event.summary, e.summary)
      return { event: e, score }
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)

  return scored.slice(0, maxCount).map((x) => x.event)
}

function buildPrompt(event: NewsEvent, related: NewsEvent[]): string {
  const lines: string[] = [
    'Primary event:',
    `Title: ${event.title}`,
    `Source: ${event.source} | Time: ${event.time}`,
    `Category: ${event.category} | Continent: ${event.continent}`,
    event.summary ? `Summary: ${event.summary}` : '',
  ].filter(Boolean)

  if (related.length > 0) {
    lines.push('', 'Related items:')
    for (const r of related) {
      lines.push(
        `- ${r.title} (${r.source}, ${r.time})${r.summary ? ` — ${r.summary}` : ''}`
      )
    }
  }

  lines.push(
    '',
    'Write a short operational summary (2–4 sentences) for a monitoring dashboard. Be concise, neutral, and factual. Do not speculate. Indicate what is happening, why it matters, and whether the situation appears ongoing. Output only the summary text, no preamble.'
  )
  return lines.join('\n')
}

async function generateWithOpenAI(prompt: string): Promise<string> {
  const key = config.openaiApiKey?.trim()
  if (!key) throw new Error('OpenAI API key not configured')

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 200,
      temperature: 0.3,
    }),
  })

  if (!res.ok) {
    const err = await res.text()
    throw new Error(`OpenAI API error: ${res.status} ${err}`)
  }

  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> }
  const text = data.choices?.[0]?.message?.content?.trim()
  if (!text) throw new Error('Empty response from OpenAI')
  return text
}

export type SummaryResult = {
  summary: string
  fromCache: boolean
  error?: string
}

/**
 * Get or generate operational summary for an event. Uses cache by event id.
 * Falls back to event summary or a short message if generation fails.
 */
export async function getOperationalSummary(
  eventId: string,
  event: NewsEvent,
  allEvents: NewsEvent[]
): Promise<SummaryResult> {
  const cached = cache.get(eventId)
  if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
    return { summary: cached.summary, fromCache: true }
  }

  const fallbackSummary =
    event.summary?.trim() || 'No summary available for this event.'

  if (!config.openaiApiKey?.trim()) {
    return { summary: fallbackSummary, fromCache: false }
  }

  const related = findRelatedEvents(event, allEvents)
  const prompt = buildPrompt(event, related)

  try {
    const summary = await generateWithOpenAI(prompt)
    const normalized = summary.replace(/\n+/g, ' ').trim()
    cache.set(eventId, { summary: normalized, cachedAt: Date.now() })
    logger.info('summary', 'Generated operational summary', {
      eventId,
      relatedCount: related.length,
    })
    return { summary: normalized, fromCache: false }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    logger.warn('summary', 'Summary generation failed, using fallback', {
      eventId,
      error: msg,
    })
    return {
      summary: fallbackSummary,
      fromCache: false,
      error: msg,
    }
  }
}
