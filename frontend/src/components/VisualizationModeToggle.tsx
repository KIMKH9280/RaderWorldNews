import type { MapVizMode } from '@/types/map'
import { MAP_VIZ_MODES } from '@/types/map'

const LABELS: Record<MapVizMode, string> = {
  points: 'Points',
  clusters: 'Clusters',
  heatmap: 'Heatmap',
}

type Props = {
  value: MapVizMode
  onChange: (mode: MapVizMode) => void
}

export function VisualizationModeToggle({ value, onChange }: Props) {
  return (
    <div className="flex flex-col gap-2">
      <div className="text-xs font-medium uppercase tracking-wider text-[#7aa694]">
        MAP VIEW
      </div>
      <div className="flex flex-wrap gap-1.5">
        {MAP_VIZ_MODES.map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => onChange(mode)}
            className={
              'rounded border px-2 py-1.5 text-xs transition-colors ' +
              (value === mode
                ? 'border-[#00ff9c] bg-[#00ff9c]/10 text-[#00ff9c]'
                : 'border-[rgba(0,255,156,0.2)] bg-[#0b0f0f] text-[#d7ffe9] hover:border-[#00ff9c]/40')
            }
          >
            {LABELS[mode]}
          </button>
        ))}
      </div>
    </div>
  )
}
