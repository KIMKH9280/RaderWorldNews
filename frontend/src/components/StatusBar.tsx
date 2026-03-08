import type { MapVizMode } from '@/types/map'
import type { BackendStats } from '@/types/dashboard'

function formatLatestTime(iso: string | null): string {
  if (!iso) return '—'
  try {
    const d = new Date(iso)
    return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  } catch {
    return '—'
  }
}

const MAP_VIZ_LABELS: Record<MapVizMode, string> = {
  points: 'Points',
  clusters: 'Clusters',
  heatmap: 'Heatmap',
}

type Props = {
  selectedContinent: string | null
  selectedCategory: string | null
  mapVizMode?: MapVizMode
  totalCount: number
  filteredCount: number
  renderedCount?: number
  backendStatus: 'CONNECTED' | 'DISCONNECTED'
  wsStatus?: 'connecting' | 'connected' | 'disconnected'
  backendStats?: BackendStats
  latestEventTime?: string | null
}

export function StatusBar({
  selectedContinent,
  selectedCategory,
  mapVizMode,
  totalCount,
  filteredCount,
  renderedCount,
  backendStatus,
  wsStatus,
  backendStats,
  latestEventTime = null,
}: Props) {
  const providerMode = backendStats?.providerMode ?? '—'
  const restOk = backendStatus === 'CONNECTED'
  const wsOk = wsStatus === 'connected'
  const wsConnecting = wsStatus === 'connecting'

  return (
    <footer
      className="radar-status flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-[rgba(0,255,156,0.2)] bg-[#080c0c] px-4 py-2 text-[11px] text-[#7aa694]"
      role="status"
      aria-label="Operational status"
    >
      <span className="font-medium uppercase tracking-wider text-[#5a7a6a]">Status</span>
      <span className="text-[rgba(0,255,156,0.4)]">|</span>

      <span className="flex items-center gap-1.5">
        <span className="font-medium text-[#5a7a6a]">Provider</span>
        <span className="rounded bg-[rgba(0,255,156,0.06)] px-1.5 py-0.5 font-medium text-[#7aa694]">
          {providerMode}
        </span>
      </span>

      <span className="text-[rgba(0,255,156,0.4)]">|</span>

      <span className="flex items-center gap-2">
        <span
          className={
            'inline-flex h-2 w-2 shrink-0 rounded-full ' +
            (restOk ? 'bg-[#00ff9c]' : 'bg-[#ff3b3b]')
          }
          aria-hidden
        />
        <span className={restOk ? 'text-[#7aa694]' : 'text-[#ff3b3b]'}>
          REST {backendStatus}
        </span>
        <span
          className={
            'inline-flex h-2 w-2 shrink-0 rounded-full ' +
            (wsOk ? 'bg-[#00ff9c]' : wsConnecting ? 'bg-[#7aa694] animate-pulse' : 'bg-[#ff3b3b]')
          }
          aria-hidden
        />
        <span
          className={
            wsOk ? 'text-[#7aa694]' : wsConnecting ? 'text-[#7aa694]' : 'text-[#ff3b3b]'
          }
        >
          WS {wsStatus?.toUpperCase() ?? '—'}
        </span>
      </span>

      <span className="text-[rgba(0,255,156,0.4)]">|</span>

      <span className="flex items-center gap-1.5">
        <span className="font-medium text-[#5a7a6a]">Events</span>
        <span className="tabular-nums text-[#d7ffe9]">
          {filteredCount}
          {totalCount !== filteredCount && <span className="text-[#7aa694]"> / {totalCount}</span>}
        </span>
        {renderedCount != null && renderedCount !== filteredCount && (
          <span className="text-[#5a7a6a]">({renderedCount} map)</span>
        )}
      </span>

      <span className="text-[rgba(0,255,156,0.4)]">|</span>

      <span className="flex items-center gap-1.5">
        <span className="font-medium text-[#5a7a6a]">Latest</span>
        <span className="tabular-nums text-[#7aa694]">{formatLatestTime(latestEventTime)}</span>
      </span>

      <span className="text-[rgba(0,255,156,0.4)]">|</span>

      <span className="flex items-center gap-1.5">
        <span className="font-medium text-[#5a7a6a]">Cont</span>
        <span>{selectedContinent ?? 'All'}</span>
      </span>
      <span className="flex items-center gap-1.5">
        <span className="font-medium text-[#5a7a6a]">Cat</span>
        <span>{selectedCategory ?? 'All'}</span>
      </span>

      {mapVizMode != null && (
        <>
          <span className="text-[rgba(0,255,156,0.4)]">|</span>
          <span className="flex items-center gap-1.5">
            <span className="font-medium text-[#5a7a6a]">Map</span>
            <span className="rounded bg-[rgba(0,255,156,0.06)] px-1.5 py-0.5 text-[#7aa694]">
              {MAP_VIZ_LABELS[mapVizMode]}
            </span>
          </span>
        </>
      )}
    </footer>
  )
}
