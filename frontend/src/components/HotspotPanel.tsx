import type { HotspotSummary } from '@/services/eventSelectors'

type Props = {
  summary: HotspotSummary | null
  timelineMode: 'LIVE' | 'PLAYBACK'
}

function RankList({
  title,
  items,
  emptyMessage,
}: {
  title: string
  items: { name: string; count: number }[]
  emptyMessage: string
}) {
  return (
    <div className="rounded border border-[rgba(0,255,156,0.12)] bg-[#050505]/60 p-2.5">
      <div className="mb-1.5 text-[10px] font-medium uppercase tracking-wider text-[#5a7a6a]">
        {title}
      </div>
      {items.length === 0 ? (
        <p className="text-xs text-[#5a7a6a]">{emptyMessage}</p>
      ) : (
        <ul className="space-y-1">
          {items.map(({ name, count }, i) => (
            <li key={name} className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5">
                <span className="tabular-nums text-[#5a7a6a] w-3.5">{i + 1}</span>
                <span className="text-[#b0ddc8] truncate">{name}</span>
              </span>
              <span className="tabular-nums font-medium text-[#00ff9c]">{count}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function HotspotPanel({ summary, timelineMode }: Props) {
  if (!summary) {
    return (
      <div className="rounded border border-[rgba(0,255,156,0.2)] bg-[#0b0f0f] p-3">
        <div className="text-xs font-medium uppercase tracking-wider text-[#7aa694]">
          HOT ZONES / AGGREGATES
        </div>
        <p className="mt-2 text-xs text-[#5a7a6a]">No event window available.</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3 rounded border border-[rgba(0,255,156,0.2)] bg-[#0b0f0f] p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wider text-[#7aa694]">
          Last 1h summary
        </span>
        <span
          className={
            'rounded px-1.5 py-0.5 text-[10px] font-medium uppercase ' +
            (timelineMode === 'LIVE'
              ? 'bg-[#00ff9c]/15 text-[#00ff9c]'
              : 'bg-[#7aa694]/15 text-[#7aa694]')
          }
        >
          {timelineMode === 'LIVE' ? 'LIVE' : 'PLAYBACK'}
        </span>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <RankList
          title="Hot zones (region)"
          items={summary.byContinent}
          emptyMessage="No regional activity"
        />
        <RankList
          title="Aggregates (category)"
          items={summary.byCategory}
          emptyMessage="No category activity"
        />
      </div>
      <div className="border-t border-[rgba(0,255,156,0.1)] pt-2 text-[10px] text-[#5a7a6a]">
        <span className="font-medium text-[#7aa694]">{summary.total}</span> events in window
      </div>
    </div>
  )
}
