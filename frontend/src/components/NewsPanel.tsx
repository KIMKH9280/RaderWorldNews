import { memo, forwardRef, useEffect, useRef } from 'react'
import type { NewsEvent } from '@/types/news'
import { getEventPriority, isEventImportant } from '@/utils/eventState'
import type { EventPriority } from '@/utils/eventState'

type Props = {
  events: NewsEvent[]
  loading?: boolean
  error?: string | null
  onSelectEvent?: (evt: NewsEvent) => void
  selectedEventId?: string | null
  /** IDs of recently arrived events (for "new" styling). */
  newEventIds?: Set<string>
  totalFilteredCount?: number
  truncated?: boolean
}

function formatTime(iso: string): string {
  try {
    const d = new Date(iso)
    return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
  } catch {
    return iso
  }
}

const MAX_TITLE_LENGTH = 88

function truncateTitle(title: string): string {
  if (title.length <= MAX_TITLE_LENGTH) return title
  return title.slice(0, MAX_TITLE_LENGTH).trimEnd() + '…'
}

type FeedItemProps = {
  evt: NewsEvent
  isSelected: boolean
  isNew: boolean
  onSelect: (evt: NewsEvent) => void
}

const PRIORITY_LABEL: Record<EventPriority, string> = { High: 'High', Medium: 'Med', Low: 'Low' }

const FeedItem = memo(forwardRef<HTMLLIElement, FeedItemProps>(function FeedItem(
  { evt, isSelected, isNew, onSelect },
  ref
) {
  const priority = getEventPriority(evt)
  const important = isEventImportant(evt)
  return (
    <li
      ref={ref}
      role="button"
      tabIndex={0}
      onClick={() => onSelect(evt)}
      onKeyDown={(e) => e.key === 'Enter' && onSelect(evt)}
      className={
        'rounded border-l-4 py-2.5 pl-3 pr-2.5 cursor-pointer transition-all duration-200 ' +
        (isSelected
          ? 'border-[rgba(255,255,255,0.5)] bg-[rgba(255,255,255,0.04)]'
          : 'hover:bg-[rgba(0,255,156,0.04)] hover:border-[#00ff9c]/35 ' +
            (isNew ? 'border-[#00ffaa]/60 bg-[#00ff9c]/06 feed-item-new' : 'border-transparent'))
      }
    >
      <div className="flex items-start justify-between gap-2">
        <div
          className={
            'min-w-0 flex-1 text-sm leading-snug ' +
            (isSelected ? 'font-semibold text-[#ffffff]' : 'font-medium text-[#d7ffe9]/95')
          }
        >
          {truncateTitle(evt.title)}
        </div>
        <span
          className={
            'shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium uppercase ' +
            (priority === 'High'
              ? 'bg-[#00ff9c]/20 text-[#00cc88]'
              : priority === 'Medium'
                ? 'bg-[rgba(0,255,156,0.1)] text-[#7aa694]'
                : 'bg-[rgba(0,255,156,0.06)] text-[#5a7a6a]')
          }
        >
          {PRIORITY_LABEL[priority]}
        </span>
      </div>
      <div
        className={
          'mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] ' +
          (isSelected ? 'text-[#ffffff]/90' : 'text-[#7aa694]')
        }
      >
        <span className="truncate max-w-[120px]" title={evt.source}>
          {evt.source}
        </span>
        <span className={isSelected ? 'text-[#ffffff]/50' : 'text-[#5a7a6a]'}>·</span>
        <span>{formatTime(evt.time)}</span>
        <span className={isSelected ? 'text-[#ffffff]/50' : 'text-[#5a7a6a]'}>·</span>
        <span
          className={
            'rounded px-1.5 py-0.5 font-medium ' +
            (isSelected
              ? 'bg-[rgba(255,255,255,0.1)] text-[#ffffff]'
              : important
                ? 'bg-[#00ff9c]/15 text-[#00cc88]'
                : 'bg-[rgba(0,255,156,0.08)] text-[#7aa694]')
          }
        >
          {evt.category}
        </span>
        <span className={isSelected ? 'text-[#ffffff]/90' : 'text-[#00ff9c]/80'}>
          {evt.continent}
        </span>
      </div>
    </li>
  )
}))

export function NewsPanel({
  events,
  loading,
  error,
  onSelectEvent,
  selectedEventId,
  newEventIds,
  totalFilteredCount = 0,
  truncated = false,
}: Props) {
  const selectedItemRef = useRef<HTMLLIElement>(null)

  useEffect(() => {
    if (!selectedEventId) return
    selectedItemRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [selectedEventId])

  if (error) {
    return (
      <div className="flex h-full flex-col">
        <div className="text-xs font-medium uppercase tracking-wider text-[#7aa694]">
          LIVE FEED
        </div>
        <div className="mt-3 flex flex-1 items-center justify-center rounded border border-[#ff3b3b]/30 bg-[#ff3b3b]/5 p-4 text-sm text-[#ff3b3b]">
          {error}
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-medium uppercase tracking-wider text-[#7aa694]">
          LIVE FEED
        </div>
        {truncated && totalFilteredCount > 0 && (
          <span className="shrink-0 text-[10px] text-[#7aa694]">
            {events.length} / {totalFilteredCount}
          </span>
        )}
      </div>
      <div className="mt-2.5 flex-1 min-h-0 overflow-y-auto rounded border border-[rgba(0,255,156,0.18)] bg-[#0b0f0f]">
        {loading ? (
          <div className="flex flex-1 items-center justify-center p-6 text-sm text-[#7aa694]">
            Loading…
          </div>
        ) : events.length === 0 ? (
          <div className="flex flex-1 items-center justify-center p-6 text-sm text-[#7aa694]">
            No events
          </div>
        ) : (
          <ul className="space-y-1 p-2">
            {events.map((evt) => (
              <FeedItem
                key={evt.id}
                ref={selectedEventId === evt.id ? selectedItemRef : undefined}
                evt={evt}
                isSelected={selectedEventId === evt.id}
                isNew={newEventIds?.has(evt.id) ?? false}
                onSelect={onSelectEvent ?? (() => {})}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
