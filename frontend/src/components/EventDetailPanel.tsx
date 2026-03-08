import { useState, useEffect, useCallback } from 'react'
import type { NewsEvent } from '@/types/news'
import type { Continent } from '@/types/continent'
import type { EventCategory } from '@/types/news'
import { translateEvent, translateText, getEventSummary } from '@/services/newsService'
import type { TranslationResponse } from '@/services/newsService'

function formatTime(iso: string): string {
  try {
    const d = new Date(iso)
    return d.toLocaleString(undefined, {
      dateStyle: 'short',
      timeStyle: 'medium',
    })
  } catch {
    return iso
  }
}

function formatLatestTime(iso: string | null): string {
  if (!iso) return '—'
  try {
    const d = new Date(iso)
    return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  } catch {
    return '—'
  }
}

export type EmptyStateSummary = {
  continent: Continent | null
  category: EventCategory | null
  visibleCount: number
  latestEventTime: string | null
} | null

type Props = {
  event: NewsEvent | null
  onClearSelection?: () => void
  emptyStateSummary?: EmptyStateSummary
}

const DEFAULT_EMPTY_SUMMARY: EmptyStateSummary = {
  continent: null,
  category: null,
  visibleCount: 0,
  latestEventTime: null,
}

export function EventDetailPanel({ event, onClearSelection, emptyStateSummary }: Props) {
  const [showTranslated, setShowTranslated] = useState(false)
  const [translationData, setTranslationData] = useState<TranslationResponse | null>(null)
  const [translationLoading, setTranslationLoading] = useState(false)
  const [translationError, setTranslationError] = useState<string | null>(null)
  const [operationalSummary, setOperationalSummary] = useState<string | null>(null)
  const [translatedOperationalSummary, setTranslatedOperationalSummary] = useState<string | null>(null)
  const [summaryLoading, setSummaryLoading] = useState(false)
  const [summaryError, setSummaryError] = useState<string | null>(null)
  const [technicalOpen, setTechnicalOpen] = useState(false)

  useEffect(() => {
    setShowTranslated(false)
    setTranslationData(null)
    setTranslationError(null)
    setTranslatedOperationalSummary(null)
    setOperationalSummary(null)
    setSummaryError(null)
  }, [event?.id])

  useEffect(() => {
    if (!event?.id) return
    let cancelled = false
    setSummaryLoading(true)
    setSummaryError(null)
    getEventSummary(event.id)
      .then((res) => {
        if (!cancelled) {
          setOperationalSummary(res.summary)
          if (res.error) setSummaryError(res.error)
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setSummaryError(e instanceof Error ? e.message : 'Summary unavailable')
          setOperationalSummary(event.summary ?? null)
        }
      })
      .finally(() => {
        if (!cancelled) setSummaryLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [event?.id, event?.summary])

  const handleTranslate = useCallback(async () => {
    if (!event) return
    if (translationData && translationData.translationStatus === 'success') {
      setShowTranslated(true)
      setTranslationError(null)
      if (operationalSummary && !translatedOperationalSummary) {
        translateText(operationalSummary)
          .then((r) => r.translationStatus === 'success' && setTranslatedOperationalSummary(r.translatedText))
          .catch(() => {})
      }
      return
    }
    setTranslationLoading(true)
    setTranslationError(null)
    try {
      const [eventResult, summaryResult] = await Promise.all([
        translateEvent(event.id, event.title, event.summary),
        operationalSummary ? translateText(operationalSummary) : Promise.resolve(null),
      ])
      setTranslationData(eventResult)
      if (summaryResult?.translationStatus === 'success') {
        setTranslatedOperationalSummary(summaryResult.translatedText)
      }
      if (eventResult.translationStatus === 'success') {
        setShowTranslated(true)
      } else {
        setTranslationError(eventResult.errorMessage ?? 'Translation failed')
      }
    } catch (e) {
      setTranslationError(e instanceof Error ? e.message : 'Translation failed')
    } finally {
      setTranslationLoading(false)
    }
  }, [event, translationData, operationalSummary, translatedOperationalSummary])

  if (!event) {
    const summary = emptyStateSummary ?? DEFAULT_EMPTY_SUMMARY
    return (
      <div className="rounded border border-[rgba(0,255,156,0.2)] bg-[#0b0f0f] p-4">
        <div className="text-xs font-medium uppercase tracking-wider text-[#7aa694]">
          EVENT DETAIL
        </div>
        <div className="mt-3 flex flex-col gap-4 py-4">
          <p className="text-center text-sm leading-relaxed text-[#7aa694]">
            지도 또는 피드에서 이벤트를 선택하세요.
          </p>
          <div className="rounded border border-[rgba(0,255,156,0.12)] bg-[#050505]/60 p-3 text-xs">
            <div className="mb-2 text-[10px] font-medium uppercase tracking-wider text-[#5a7a6a]">
              Current view
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[#7aa694]">
              <span className="text-[#5a7a6a]">Continent</span>
              <span>{summary.continent ?? 'All'}</span>
              <span className="text-[#5a7a6a]">Category</span>
              <span>{summary.category ?? 'All'}</span>
              <span className="text-[#5a7a6a]">Visible events</span>
              <span className="tabular-nums">{summary.visibleCount}</span>
              <span className="text-[#5a7a6a]">Latest detected</span>
              <span className="tabular-nums">{formatLatestTime(summary.latestEventTime)}</span>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="rounded border border-[rgba(0,255,156,0.28)] bg-[#0b0f0f] p-4 ring-2 ring-[#00ff9c]/25 shadow-[0_0_0_1px_rgba(0,255,156,0.12)]">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium uppercase tracking-wider text-[#7aa694]">
            EVENT DETAIL
          </span>
          <span className="rounded bg-[#00ff9c]/18 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#00ff9c]">
            Active detection
          </span>
        </div>
        {onClearSelection && (
          <button
            type="button"
            onClick={onClearSelection}
            className="text-xs text-[#7aa694] hover:text-[#00ff9c] transition-colors"
          >
            Clear
          </button>
        )}
      </div>
      <div className="mt-3 space-y-3 text-sm">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[#d7ffe9] font-medium leading-snug min-w-0 flex-1">
              {showTranslated && translationData?.translationStatus === 'success'
                ? translationData.translatedTitle
                : event.title}
            </div>
            <button
              type="button"
              onClick={() => (showTranslated ? setShowTranslated(false) : handleTranslate())}
              disabled={translationLoading}
              className="shrink-0 rounded border border-[rgba(0,255,156,0.3)] bg-[rgba(0,255,156,0.06)] px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-[#00ff9c] hover:bg-[rgba(0,255,156,0.1)] disabled:opacity-60"
            >
              {showTranslated ? '원문 보기' : translationLoading ? '…' : '번역 보기'}
            </button>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-[#7aa694]">
            <span>{event.source}</span>
            <span className="text-[#5a7a6a]">·</span>
            <span>{formatTime(event.time)}</span>
          </div>
        </div>
        <div className="rounded border border-[rgba(0,255,156,0.1)] bg-[#050505]/40 p-2.5">
          <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
            <span className="text-[#5a7a6a]">Category</span>
            <span className="text-[#d7ffe9]">{event.category}</span>
            <span className="text-[#5a7a6a]">Continent</span>
            <span className="text-[#00ff9c]">{event.continent}</span>
          </div>
        </div>
        {event.relatedLocations && event.relatedLocations.length > 0 && (
          <div className="rounded border border-[rgba(0,255,156,0.08)] bg-[#050505]/30 px-2.5 py-1.5">
            <div className="text-[10px] font-medium uppercase tracking-wider text-[#5a7a6a] mb-1">
              Related regions
            </div>
            <p className="text-xs text-[#7aa694]">
              {event.relatedLocations.slice(0, 3).map((r) => r.name).join(' · ')}
            </p>
          </div>
        )}
        <div className="border-t border-[rgba(0,255,156,0.1)] pt-2">
          <div className="text-[10px] font-medium uppercase tracking-wider text-[#5a7a6a] mb-1.5">
            Operational summary
          </div>
          {summaryLoading ? (
            <p className="text-xs text-[#7aa694] italic">Generating summary…</p>
          ) : operationalSummary ? (
            <div>
              <p className="text-xs text-[#7aa694] leading-relaxed">
                {showTranslated && translatedOperationalSummary
                  ? translatedOperationalSummary
                  : operationalSummary}
              </p>
              {summaryError && (
                <p className="mt-1 text-[10px] text-[#5a7a6a]">Using event description (AI unavailable).</p>
              )}
            </div>
          ) : summaryError ? (
            <div className="flex flex-col gap-1">
              {event.summary && (
                <p className="text-xs text-[#7aa694] leading-relaxed">{event.summary}</p>
              )}
              <p className="text-[10px] text-[#c08070]">Summary unavailable. {summaryError}</p>
            </div>
          ) : (
            event.summary && (
              <p className="text-xs text-[#7aa694] leading-relaxed">{event.summary}</p>
            )
          )}
        </div>
        {(showTranslated && translationData?.translationStatus === 'success' && translationData.translatedSummary) && (
          <div className="border-t border-[rgba(0,255,156,0.1)] pt-2 text-xs text-[#7aa694] leading-relaxed">
            {translationData.translatedSummary}
          </div>
        )}
        {translationError && (
          <div className="flex items-center justify-between gap-2 rounded border border-[rgba(255,120,80,0.2)] bg-[rgba(255,80,60,0.06)] px-2 py-1.5 text-[10px] text-[#c08070]">
            <span>{translationError}</span>
            <button
              type="button"
              onClick={handleTranslate}
              className="shrink-0 text-[#00ff9c] hover:underline"
            >
              Retry
            </button>
          </div>
        )}
        {event.url && (
          <div className="border-t border-[rgba(0,255,156,0.1)] pt-2">
            <a
              href={event.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-[#00ff9c] hover:underline"
            >
              Open article →
            </a>
          </div>
        )}
        <div className="border-t border-[rgba(0,255,156,0.1)] pt-2">
          <button
            type="button"
            onClick={() => setTechnicalOpen((o) => !o)}
            className="text-[10px] font-medium uppercase tracking-wider text-[#5a7a6a] hover:text-[#7aa694] flex items-center gap-1"
          >
            {technicalOpen ? '▼' : '▶'} Technical info
          </button>
          {technicalOpen && (
            <div className="mt-1.5 rounded border border-[rgba(0,255,156,0.08)] bg-[#050505]/40 p-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
              <span className="text-[#5a7a6a]">Latitude</span>
              <span className="text-[#d7ffe9] font-mono">{event.lat.toFixed(4)}</span>
              <span className="text-[#5a7a6a]">Longitude</span>
              <span className="text-[#d7ffe9] font-mono">{event.lng.toFixed(4)}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
