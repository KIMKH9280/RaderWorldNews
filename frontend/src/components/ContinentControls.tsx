import type { Continent } from '@/types/continent'
import { CONTINENTS } from '@/types/continent'

type Props = {
  selected: Continent | null
  onSelect: (c: Continent | null) => void
  /** Total event count per continent (from full/visible events, not filtered). Used for button labels. */
  totalContinentCounts?: Record<Continent, number>
}

export function ContinentControls({ selected, onSelect, totalContinentCounts }: Props) {
  return (
    <div className="flex flex-col gap-2">
      <div className="text-xs font-medium uppercase tracking-wider text-[#7aa694]">
        CONTINENTS
      </div>
      <div className="flex flex-col gap-1.5">
        {CONTINENTS.map((continent) => {
          const count = totalContinentCounts?.[continent] ?? 0
          const isSelected = selected === continent
          return (
            <button
              key={continent}
              type="button"
              onClick={() => onSelect(isSelected ? null : continent)}
              className={
                'flex items-center justify-between rounded border px-3 py-2 text-left text-sm transition-colors ' +
                (isSelected
                  ? 'border-[#00ff9c] bg-[#00ff9c]/10 text-[#00ff9c]'
                  : 'opacity-40 border-[rgba(0,255,156,0.2)] bg-[#0b0f0f] text-[#d7ffe9] hover:opacity-70 hover:border-[#00ff9c]/40')
              }
            >
              <span>{continent}</span>
              {totalContinentCounts != null && (
                <span className="min-w-[1.25rem] rounded bg-[rgba(0,255,156,0.12)] px-1.5 py-0.5 text-[10px] tabular-nums text-[#7aa694]">
                  {count}
                </span>
              )}
            </button>
          )
        })}
      </div>
      {selected !== null && (
        <button
          type="button"
          onClick={() => onSelect(null)}
          className="mt-2 text-xs text-[#7aa694] hover:text-[#00ff9c]"
        >
          Clear filter
        </button>
      )}
    </div>
  )
}
