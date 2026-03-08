import type { EventCategory } from '@/types/news'
import { EVENT_CATEGORIES } from '@/types/news'

type Props = {
  selected: EventCategory | null
  onSelect: (c: EventCategory | null) => void
  /** Event count per category (for situational awareness). */
  categoryCounts?: Record<string, number>
}

export function CategoryFilter({ selected, onSelect, categoryCounts }: Props) {
  const total = categoryCounts
    ? Object.values(categoryCounts).reduce((a, b) => a + b, 0)
    : 0
  return (
    <div className="flex flex-col gap-2">
      <div className="text-xs font-medium uppercase tracking-wider text-[#7aa694]">
        CATEGORY
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => onSelect(null)}
          className={
            'inline-flex items-center gap-1.5 rounded border px-2 py-1.5 text-xs transition-colors ' +
            (selected === null
              ? 'border-[#00ff9c] bg-[#00ff9c]/10 text-[#00ff9c]'
              : 'border-[rgba(0,255,156,0.2)] bg-[#0b0f0f] text-[#d7ffe9] hover:border-[#00ff9c]/40')
          }
        >
          All
          {categoryCounts != null && (
            <span className="rounded bg-[rgba(0,255,156,0.1)] px-1 py-0.5 text-[10px] tabular-nums text-[#7aa694]">
              {total}
            </span>
          )}
        </button>
        {EVENT_CATEGORIES.map((cat) => {
          const count = categoryCounts?.[cat] ?? 0
          return (
            <button
              key={cat}
              type="button"
              onClick={() => onSelect(selected === cat ? null : cat)}
              className={
                'inline-flex items-center gap-1.5 rounded border px-2 py-1.5 text-xs transition-colors ' +
                (selected === cat
                  ? 'border-[#00ff9c] bg-[#00ff9c]/10 text-[#00ff9c]'
                  : 'border-[rgba(0,255,156,0.2)] bg-[#0b0f0f] text-[#d7ffe9] hover:border-[#00ff9c]/40')
              }
            >
              {cat}
              {categoryCounts != null && (
                <span className="min-w-[1rem] rounded bg-[rgba(0,255,156,0.08)] px-1 py-0.5 text-[10px] tabular-nums text-[#7aa694]">
                  {count}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
