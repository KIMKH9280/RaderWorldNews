import { Header } from '@/components/Header'
import { ContinentControls } from '@/components/ContinentControls'
import { CategoryFilter } from '@/components/CategoryFilter'
import { VisualizationModeToggle } from '@/components/VisualizationModeToggle'
import { WorldMap } from '@/components/WorldMap'
import { RadarOverlay } from '@/components/RadarOverlay'
import { NewsPanel } from '@/components/NewsPanel'
import { EventDetailPanel } from '@/components/EventDetailPanel'
import { StatusBar } from '@/components/StatusBar'
import { useDashboardState } from '@/hooks/useDashboardState'
import { useRef } from 'react'

export function Dashboard() {
  const mapWrapperRef = useRef<HTMLDivElement>(null)
  const [state, actions] = useDashboardState(mapWrapperRef)

  return (
    <div className="flex h-full min-h-screen flex-col bg-[#050505] text-[#d7ffe9]">
      <Header />

      <main className="flex flex-1 min-h-0">
        <aside className="w-52 shrink-0 border-r border-[rgba(0,255,156,0.2)] bg-[#0b0f0f] p-4 flex flex-col gap-6">
          <ContinentControls
            selected={state.selectedContinent}
            onSelect={actions.setSelectedContinent}
            totalContinentCounts={state.totalContinentCounts}
          />
          <CategoryFilter
            selected={state.selectedCategory}
            onSelect={actions.setSelectedCategory}
            categoryCounts={state.categoryCounts}
          />
          <VisualizationModeToggle
            value={state.mapVizMode}
            onChange={actions.setMapVizMode}
          />
        </aside>

        <section className="relative flex flex-1 min-w-0 flex-col p-4">
          <div ref={mapWrapperRef} className="relative h-full w-full min-h-[300px]">
            <WorldMap
              events={state.mapEvents}
              allEvents={state.events}
              selectedContinent={state.selectedContinent}
              onContinentSelect={actions.setSelectedContinent}
              selectedEventId={state.selectedEventId}
              onSelectEvent={actions.selectEvent}
              newEventIds={state.newEventIds}
              visualizationMode={state.mapVizMode}
              flyToEventId={state.flyToEventId}
              onFlyToComplete={actions.clearFlyToEventId}
            />
            <RadarOverlay
              width={state.mapSize.width}
              height={state.mapSize.height}
              pulseTrigger={state.pulseTrigger}
            />
          </div>
        </section>

        <aside
          className={`right-panel w-80 shrink-0 flex flex-col min-h-0 border-l border-[rgba(0,255,156,0.2)] bg-[#0b0f0f] relative overflow-hidden ${state.selectedEventId ? 'detail-open' : ''}`}
        >
          <div className="slide-feed">
            <div className="flex h-full flex-col p-4">
              <div className="flex-1 min-h-0">
                <NewsPanel
                  events={state.feedItems}
                  loading={state.loading}
                  error={state.error}
                  onSelectEvent={actions.selectEventFromFeed}
                  selectedEventId={state.selectedEventId}
                  newEventIds={state.newEventIds}
                  totalFilteredCount={state.filteredCount}
                  truncated={state.feedTruncated}
                />
              </div>
            </div>
          </div>
          <div className="slide-detail">
            <div className="panel-hdr flex items-center justify-between border-b border-[rgba(0,255,156,0.2)] px-4 py-3">
              <span className="text-xs font-medium uppercase tracking-wider text-[#7aa694]">◈ 이벤트 상세</span>
              <button
                type="button"
                onClick={() => actions.setSelectedEventId(null)}
                className="back-btn text-xs text-[#7aa694] hover:text-[#00ff9c] transition-colors"
              >
                ↑ 목록으로
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-4">
              <EventDetailPanel
                event={state.selectedEvent}
                onClearSelection={() => actions.setSelectedEventId(null)}
                emptyStateSummary={{
                  continent: state.selectedContinent,
                  category: state.selectedCategory,
                  visibleCount: state.filteredCount,
                  latestEventTime: state.latestEventTime,
                }}
              />
            </div>
          </div>
        </aside>
      </main>

      <StatusBar
        selectedContinent={state.selectedContinent}
        selectedCategory={state.selectedCategory}
        mapVizMode={state.mapVizMode}
        totalCount={state.totalCount}
        filteredCount={state.filteredCount}
        renderedCount={state.mapEvents.length}
        backendStatus={state.backendStatus}
        wsStatus={state.wsStatus}
        backendStats={state.backendStats}
        latestEventTime={state.latestEventTime}
      />
    </div>
  )
}
