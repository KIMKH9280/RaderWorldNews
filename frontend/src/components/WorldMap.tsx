import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { Map as MapLibreMap } from 'maplibre-gl'
import { getBoundsForContinent } from '@/data/continentBounds'
import { fetchWorldGeoJSON, type WorldFeatureCollection } from '@/data/worldGeoJSON'
import type { Continent } from '@/types/continent'
import type { NewsEvent } from '@/types/news'
import type { MapVizMode } from '@/types/map'
import { DEFAULT_MAP_VIZ_MODE } from '@/config/limits'
import { RelationshipArcsOverlay } from '@/components/RelationshipArcsOverlay'
import { ContinentOutlineOverlay } from '@/components/ContinentOutlineOverlay'
import { SelectedDotOverlay } from '@/components/SelectedDotOverlay'
import {
  EVENTS_SOURCE,
  EVENTS_CLUSTERS_SOURCE,
  CLUSTER_HOVER_SOURCE,
  RELATIONSHIP_LINES_SOURCE,
  RELATIONSHIP_PULSES_SOURCE,
  LAYER_IDS,
  getLayerVisibility,
  getPointLayerConfig,
  getHeatmapLayerConfig,
  getClusterGlowLayerConfig,
  getClusterCircleLayerConfig,
  getClusterCountLayerConfig,
  getClusterUnclusteredLayerConfig,
  getClusterHoverLayerConfig,
  getRelationshipLineLayerConfig,
  getRelationshipPulseLayerConfig,
} from '@/services/mapLayers'
import { getFlyToOptions } from '@/services/mapService'
import { getEventPriority, isEventImportant, isEventAged } from '@/utils/eventState'

 const CARTO_DARK_STYLE_URL = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json'

const CARTO_RASTER_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
  sources: {
    osm: {
      type: 'raster',
      tiles: [
        'https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png',
        'https://b.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png',
        'https://c.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png',
      ],
      tileSize: 256,
      attribution: '© OpenStreetMap © CartoDB',
    },
  },
  layers: [
    { id: 'osm-layer', type: 'raster', source: 'osm', minzoom: 0, maxzoom: 19 },
  ],
}
const CLUSTER_RADIUS = 64
const CLUSTER_MAX_ZOOM = 14

type Props = {
  events: NewsEvent[]
  allEvents: NewsEvent[]
  selectedContinent: Continent | null
  onContinentSelect: (c: Continent | null) => void
  selectedEventId: string | null
  onSelectEvent: (evt: NewsEvent) => void
  newEventIds: Set<string>
  visualizationMode: MapVizMode
  /** When set, map flies to this event (e.g. after clicking feed). Cleared via onFlyToComplete. */
  flyToEventId: string | null
  onFlyToComplete?: () => void
}

interface EventFeatureCollection {
  type: 'FeatureCollection'
  features: Array<{
    type: 'Feature'
    id: string
    properties: {
      eventId: string
      isNew: boolean
      isSelected: boolean
      isImportant: boolean
      isAged: boolean
      priority: 'Low' | 'Medium' | 'High'
      title: string
    }
    geometry: { type: 'Point'; coordinates: [number, number] }
  }>
}

/** Returns true if the event has valid coordinates for map rendering. */
function hasValidCoordinates(e: NewsEvent): boolean {
  return (
    typeof e.lat === 'number' &&
    typeof e.lng === 'number' &&
    Number.isFinite(e.lat) &&
    Number.isFinite(e.lng) &&
    e.lat >= -90 &&
    e.lat <= 90 &&
    e.lng >= -180 &&
    e.lng <= 180
  )
}

function eventsToGeoJSON(
  events: NewsEvent[],
  selectedEventId: string | null,
  newEventIds: Set<string>
): EventFeatureCollection {
  const validEvents = events.filter(hasValidCoordinates)
  return {
    type: 'FeatureCollection',
    features: validEvents.map((e, index) => ({
      type: 'Feature' as const,
      id: e.id,
      properties: {
        eventId: e.id,
        isNew: newEventIds.has(e.id),
        isSelected: selectedEventId === e.id,
        isImportant: isEventImportant(e),
        isAged: isEventAged(validEvents, index),
        priority: getEventPriority(e),
        title: e.title,
      },
      geometry: { type: 'Point' as const, coordinates: [e.lng, e.lat] },
    })),
  }
}

export function WorldMap({
  events,
  allEvents,
  selectedContinent,
  onContinentSelect,
  selectedEventId,
  onSelectEvent,
  newEventIds,
  visualizationMode,
  flyToEventId,
  onFlyToComplete,
}: Props) {
  const mapRef = useRef<MapLibreMap | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [mapLoaded, setMapLoaded] = useState(false)
  const [showNoClustersHint, setShowNoClustersHint] = useState(false)
  const updateClusterHintRef = useRef<(() => void) | null>(null)
  const onContinentSelectRef = useRef(onContinentSelect)
  onContinentSelectRef.current = onContinentSelect
  const onSelectEventRef = useRef(onSelectEvent)
  onSelectEventRef.current = onSelectEvent
  const allEventsRef = useRef(allEvents)
  allEventsRef.current = allEvents
  const selectedContinentRef = useRef(selectedContinent)
  selectedContinentRef.current = selectedContinent
  const worldGeoJsonRef = useRef<WorldFeatureCollection | null>(null)
  const [worldGeoJSON, setWorldGeoJSON] = useState<WorldFeatureCollection | null>(null)

  const container = containerRef
  const selectedEvent = selectedEventId
    ? allEvents.find((e) => e.id === selectedEventId) ?? null
    : null

  useEffect(() => {
    const el = container.current
    if (!el) return

    const map = new maplibregl.Map({
      container: el,
      style: CARTO_DARK_STYLE_URL,
      center: [20, 20],
      zoom: 2,
    })

    map.addControl(new maplibregl.NavigationControl({}), 'top-right')

    // map.on('error', (e) => {
    //   const msg = String(e.error?.message ?? '')
    //   if (msg.includes('style') || msg.includes('Failed to load') || msg.includes('Loading')) {
    //     map.setStyle(CARTO_RASTER_STYLE)
    //   }
    // })

    map.on('error', (e) => {
      console.warn('[MapLibre error]', e.error?.message)
    })

    function addSourcesAndLayersAfterStyleLoad(geojson: WorldFeatureCollection) {
      if (map.getSource(EVENTS_CLUSTERS_SOURCE)) {
        dimBaseLayers(map)
        attachMapHandlers(map, worldGeoJsonRef)
        setMapLoaded(true)
        return
      }
      const emptyGeo = { type: 'FeatureCollection' as const, features: [] as GeoJSON.Feature[] }

      map.addSource('continents', { type: 'geojson', data: geojson })
      map.addSource(EVENTS_SOURCE, { type: 'geojson', data: emptyGeo })
      map.addSource(EVENTS_CLUSTERS_SOURCE, {
        type: 'geojson',
        data: emptyGeo,
        cluster: true,
        clusterRadius: CLUSTER_RADIUS,
        clusterMaxZoom: CLUSTER_MAX_ZOOM,
      })
      map.addSource(CLUSTER_HOVER_SOURCE, { type: 'geojson', data: emptyGeo })
      map.addSource(RELATIONSHIP_LINES_SOURCE, { type: 'geojson', data: emptyGeo })
      map.addSource(RELATIONSHIP_PULSES_SOURCE, { type: 'geojson', data: emptyGeo })

      const initialVisibility = getLayerVisibility(DEFAULT_MAP_VIZ_MODE)
      map.addLayer({
        id: 'continents-fill',
        type: 'fill',
        source: 'continents',
        paint: {
          'fill-color': '#00ff9c',
          'fill-opacity': [
            'case',
            ['boolean', ['feature-state', 'dimmed'], false], 0.02,
            ['boolean', ['feature-state', 'selected'], false], 0.14,
            ['boolean', ['feature-state', 'hover'], false], 0.05,
            0.012,
          ],
          'fill-outline-color': [
            'case',
            ['boolean', ['feature-state', 'dimmed'], false], 'rgba(0, 255, 136, 0.06)',
            ['boolean', ['feature-state', 'selected'], false], 'rgba(0, 255, 156, 0.4)',
            ['boolean', ['feature-state', 'hover'], false], 'rgba(0, 255, 156, 0.12)',
            'rgba(0, 255, 156, 0.04)',
          ],
        },
      })
      map.addLayer({
        id: 'continents-line',
        type: 'line',
        source: 'continents',
        paint: {
          'line-color': [
            'case',
            ['boolean', ['feature-state', 'dimmed'], false], 'rgba(0, 255, 136, 0.06)',
            ['boolean', ['feature-state', 'selected'], false], 'rgba(0, 255, 156, 0.45)',
            ['boolean', ['feature-state', 'hover'], false], 'rgba(0, 255, 156, 0.12)',
            'rgba(0, 255, 156, 0.05)',
          ],
          'line-width': ['case', ['boolean', ['feature-state', 'selected'], false], 1, ['boolean', ['feature-state', 'hover'], false], 0.6, 0.4],
          'line-opacity': 1,
        },
      })
      map.addLayer({
        ...getPointLayerConfig(),
        id: LAYER_IDS.points,
        source: EVENTS_SOURCE,
        layout: { visibility: initialVisibility[LAYER_IDS.points] },
      } as maplibregl.LayerSpecification)
      map.addLayer({
        ...getHeatmapLayerConfig(),
        id: LAYER_IDS.heatmap,
        source: EVENTS_SOURCE,
        layout: { visibility: initialVisibility[LAYER_IDS.heatmap] },
      } as maplibregl.LayerSpecification)
      map.addLayer({
        ...getClusterGlowLayerConfig(),
        id: LAYER_IDS.clusterGlow,
        source: EVENTS_CLUSTERS_SOURCE,
        layout: { visibility: initialVisibility[LAYER_IDS.clusterGlow] },
      } as maplibregl.LayerSpecification)
      map.addLayer({
        ...getClusterCircleLayerConfig(),
        id: LAYER_IDS.clusterCircle,
        source: EVENTS_CLUSTERS_SOURCE,
        layout: { visibility: initialVisibility[LAYER_IDS.clusterCircle] },
      } as maplibregl.LayerSpecification)
      const countConfig = getClusterCountLayerConfig()
      map.addLayer({
        ...countConfig,
        id: LAYER_IDS.clusterCount,
        source: EVENTS_CLUSTERS_SOURCE,
        layout: { ...countConfig.layout, visibility: initialVisibility[LAYER_IDS.clusterCount] },
      } as maplibregl.LayerSpecification)
      map.addLayer({
        ...getClusterUnclusteredLayerConfig(),
        id: LAYER_IDS.clusterUnclustered,
        source: EVENTS_CLUSTERS_SOURCE,
        layout: { visibility: initialVisibility[LAYER_IDS.clusterUnclustered] },
      } as maplibregl.LayerSpecification)
      map.addLayer({
        ...getClusterHoverLayerConfig(),
        id: LAYER_IDS.clusterHover,
        source: CLUSTER_HOVER_SOURCE,
        layout: { visibility: 'none' },
      } as maplibregl.LayerSpecification)
      map.addLayer({
        ...getRelationshipLineLayerConfig(),
        id: LAYER_IDS.relationshipLines,
        source: RELATIONSHIP_LINES_SOURCE,
        layout: { visibility: 'visible' },
      } as maplibregl.LayerSpecification)
      map.addLayer({
        ...getRelationshipPulseLayerConfig(),
        id: LAYER_IDS.relationshipPulses,
        source: RELATIONSHIP_PULSES_SOURCE,
        layout: { visibility: 'visible' },
      } as maplibregl.LayerSpecification)

      map.once('idle', () => {
        dimBaseLayers(map)
        attachMapHandlers(map, worldGeoJsonRef)
        setMapLoaded(true)
      })
    }

    map.on('load', () => {
      map.resize()
      runAfterStyleReady()
    })

    function runAfterStyleReady() {
      fetchWorldGeoJSON()
        .then((geojson) => {
          worldGeoJsonRef.current = geojson
          setWorldGeoJSON(geojson)
          addSourcesAndLayersAfterStyleLoad(geojson)
        })
        .catch(() => {
          const empty = { type: 'FeatureCollection' as const, features: [] }
          worldGeoJsonRef.current = empty as WorldFeatureCollection
          setWorldGeoJSON(empty as WorldFeatureCollection)
          addSourcesAndLayersAfterStyleLoad(empty as WorldFeatureCollection)
        })
    }

    function dimBaseLayers(m: MapLibreMap) {
      const s = m.getStyle()
      if (s?.layers) {
        for (const layer of s.layers) {
          if (layer.id.startsWith('events-') || layer.id.startsWith('continents-') || layer.id.startsWith('relationship-')) continue
          try {
            if (layer.type === 'symbol') m.setPaintProperty(layer.id, 'text-opacity', 0.22)
            else if (layer.type === 'line') m.setPaintProperty(layer.id, 'line-opacity', 0.28)
          } catch {
            // ignore
          }
        }
      }
    }

    function attachMapHandlers(m: MapLibreMap, worldRef: MutableRefObject<WorldFeatureCollection | null>) {
      const geojson = worldRef.current
      if (!geojson?.features.length) return
      m.on('mousemove', 'continents-fill', (e) => {
        if (e.features?.length) {
          const ids = new Set((e.features as { id?: string }[]).map((f) => f.id).filter(Boolean))
          const sel = selectedContinentRef.current
          geojson.features.forEach((f) => {
            const id = f.id ?? (f as { id?: string }).id
            if (id != null) m.setFeatureState(
              { source: 'continents', id },
              { hover: ids.has(id), selected: f.properties?.continent === sel, dimmed: sel != null && f.properties?.continent !== sel }
            )
          })
        }
      })
      m.on('mouseleave', 'continents-fill', () => {
        const sel = selectedContinentRef.current
        geojson.features.forEach((f) => {
          const id = f.id ?? (f as { id?: string }).id
          if (id != null) m.setFeatureState(
            { source: 'continents', id },
            { hover: false, selected: f.properties?.continent === sel, dimmed: sel != null && f.properties?.continent !== sel }
          )
        })
      })
      m.on('click', 'continents-fill', (e) => {
        const f = e.features?.[0] as { properties?: { continent?: Continent } } | undefined
        const c = f?.properties?.continent
        if (c) onContinentSelectRef.current(selectedContinentRef.current === c ? null : c)
      })
      m.on('click', LAYER_IDS.points, (e) => {
        const f = e.features?.[0]
        if (!f) return
        const eventId = (f.properties?.eventId as string | undefined) ?? (f as { id?: string }).id
        if (!eventId) return
        const evt = allEventsRef.current.find((x) => x.id === eventId)
        if (evt) onSelectEventRef.current(evt)
      })
      m.on('click', LAYER_IDS.clusterCircle, (e) => {
        const f = e.features?.[0]
        if (!f?.properties?.cluster_id) return
        const source = m.getSource(EVENTS_CLUSTERS_SOURCE) as maplibregl.GeoJSONSource
        if (!source) return
        const clusterId = f.properties.cluster_id as number
        const geometry = f.geometry as { type: 'Point'; coordinates: [number, number] }
        source.getClusterExpansionZoom(clusterId).then((zoom) => {
          m.flyTo({ center: geometry.coordinates, zoom: Math.min(zoom + 0.5, 16), duration: 650 })
        }).catch(() => {})
      })
      m.on('click', LAYER_IDS.clusterUnclustered, (e) => {
        const f = e.features?.[0]
        if (!f) return
        const eventId = (f.properties?.eventId as string | undefined) ?? (f as { id?: string }).id
        if (!eventId) return
        const evt = allEventsRef.current.find((x) => x.id === eventId)
        if (evt) onSelectEventRef.current(evt)
      })
      const setCursor = (cursor: string) => { m.getCanvas().style.cursor = cursor }
      m.on('mouseenter', LAYER_IDS.points, () => setCursor('pointer'))
      m.on('mouseleave', LAYER_IDS.points, () => setCursor(''))
      m.on('mouseenter', LAYER_IDS.clusterCircle, (e) => {
        setCursor('pointer')
        const f = e.features?.[0]
        if (!f?.geometry) return
        const coords = (f.geometry as { type: 'Point'; coordinates: [number, number] }).coordinates
        const hoverSource = m.getSource(CLUSTER_HOVER_SOURCE) as maplibregl.GeoJSONSource | undefined
        if (hoverSource) {
          hoverSource.setData({
            type: 'FeatureCollection',
            features: [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: coords } }],
          })
          if (m.getLayer(LAYER_IDS.clusterHover)) m.setLayoutProperty(LAYER_IDS.clusterHover, 'visibility', 'visible')
        }
      })
      m.on('mouseleave', LAYER_IDS.clusterCircle, () => {
        setCursor('')
        const hoverSource = m.getSource(CLUSTER_HOVER_SOURCE) as maplibregl.GeoJSONSource | undefined
        if (hoverSource) hoverSource.setData({ type: 'FeatureCollection', features: [] })
        if (m.getLayer(LAYER_IDS.clusterHover)) m.setLayoutProperty(LAYER_IDS.clusterHover, 'visibility', 'none')
      })
      m.on('mouseenter', LAYER_IDS.clusterUnclustered, () => setCursor('pointer'))
      m.on('mouseleave', LAYER_IDS.clusterUnclustered, () => setCursor(''))
    }

    mapRef.current = map
    return () => {
      map.remove()
      mapRef.current = null
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Resize map after container layout is ready (avoids white/blank map when parent height was 0 at init).
  useEffect(() => {
    const t = setTimeout(() => {
      mapRef.current?.resize()
    }, 100)
    return () => clearTimeout(t)
  }, [])

  // Continent state (selected + dimmed when one continent is selected)
  useEffect(() => {
    const map = mapRef.current
    const geojson = worldGeoJsonRef.current
    if (!map || !map.getSource('continents') || !geojson?.features.length) return
    geojson.features.forEach((f) => {
      const id = f.id
      if (id == null) return
      map.setFeatureState(
        { source: 'continents', id },
        {
          hover: false,
          selected: f.properties?.continent === selectedContinent,
          dimmed: selectedContinent != null && f.properties?.continent !== selectedContinent,
        }
      )
    })
  }, [selectedContinent])

  // Fit continent bounds
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (!selectedContinent) return
    const b = getBoundsForContinent(selectedContinent)
    map.fitBounds(b, { padding: 40, maxZoom: 8, duration: 800 })
  }, [selectedContinent])

  // Visualization mode: layer visibility
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapLoaded) return
    const visibility = getLayerVisibility(visualizationMode)
    Object.entries(visibility).forEach(([layerId, vis]) => {
      if (map.getLayer(layerId)) {
        map.setLayoutProperty(layerId, 'visibility', vis)
      }
    })
  }, [visualizationMode, mapLoaded])

  // Events data: sync both sources (cluster source must receive same GeoJSON to cluster it)
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapLoaded) return
    const source = map.getSource(EVENTS_SOURCE) as maplibregl.GeoJSONSource | undefined
    const clusterSource = map.getSource(EVENTS_CLUSTERS_SOURCE) as maplibregl.GeoJSONSource | undefined
    if (!source || !clusterSource) return

    const data = eventsToGeoJSON(events, selectedEventId, newEventIds)
    source.setData(data)
    clusterSource.setData(data)
    // After setData the map repaints asynchronously; run cluster hint update on next idle so it reflects new data.
    if (visualizationMode === 'clusters') {
      map.once('idle', () => updateClusterHintRef.current?.())
    }
    if (process.env.NODE_ENV === 'development' && visualizationMode === 'clusters') {
      console.log('[Cluster data] setData called', { featureCount: data.features.length })
    }
  }, [events, newEventIds, selectedEventId, mapLoaded, visualizationMode])

  // Relationship arcs are drawn by SVG overlay (RelationshipArcsOverlay). Keep GeoJSON sources empty.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapLoaded) return
    const linesSource = map.getSource(RELATIONSHIP_LINES_SOURCE) as maplibregl.GeoJSONSource | undefined
    const pulsesSource = map.getSource(RELATIONSHIP_PULSES_SOURCE) as maplibregl.GeoJSONSource | undefined
    if (!linesSource || !pulsesSource) return
    linesSource.setData({ type: 'FeatureCollection', features: [] })
    pulsesSource.setData({ type: 'FeatureCollection', features: [] })
  }, [mapLoaded])

  // Show "No cluster groups at current zoom" only when neither clusters nor unclustered points are visible (e.g. no data or all off-screen).
  useEffect(() => {
    if (visualizationMode !== 'clusters' || !mapLoaded || events.length === 0) {
      setShowNoClustersHint(false)
      return
    }
    const map = mapRef.current
    if (!map || !map.getLayer(LAYER_IDS.clusterCircle) || !map.getLayer(LAYER_IDS.clusterUnclustered)) return

    const updateHint = () => {
      try {
        const clusterCircles = map.queryRenderedFeatures({ layers: [LAYER_IDS.clusterCircle] })
        const unclusteredPoints = map.queryRenderedFeatures({ layers: [LAYER_IDS.clusterUnclustered] })
        // Only show hint when nothing is visible (no cluster groups and no individual points in view).
        setShowNoClustersHint(clusterCircles.length === 0 && unclusteredPoints.length === 0)
      } catch {
        setShowNoClustersHint(false)
      }
    }
    updateClusterHintRef.current = updateHint

    // Run after map has painted (setData → repaint → idle). Defer first check so we don't query before layers render.
    const onIdle = () => { updateHint() }
    map.once('idle', onIdle)
    const deferred = setTimeout(updateHint, 350)
    map.on('moveend', updateHint)
    map.on('zoomend', updateHint)
    return () => {
      clearTimeout(deferred)
      map.off('idle', onIdle)
      map.off('moveend', updateHint)
      map.off('zoomend', updateHint)
    }
  }, [visualizationMode, mapLoaded, events.length])

  // Fly to event only when requested (e.g. user clicked a feed item), not on every selection/zoom change
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapLoaded || !flyToEventId) return
    const evt = allEvents.find((e) => e.id === flyToEventId)
    if (!evt) return
    const options = getFlyToOptions(evt)
    map.flyTo(options)
    const onMoveEnd = () => {
      map.off('moveend', onMoveEnd)
      onFlyToComplete?.()
    }
    map.once('moveend', onMoveEnd)
  }, [flyToEventId, allEvents, mapLoaded, onFlyToComplete])

  return (
    <div className="absolute inset-0 z-10 h-full w-full rounded border border-[rgba(0,255,156,0.2)] overflow-hidden">
      <div
        ref={containerRef}
        className="absolute inset-0 h-full w-full"
        style={{ minHeight: 300, height: '100%' }}
      />
      <RelationshipArcsOverlay
        mapRef={mapRef}
        containerRef={containerRef}
        selectedEvent={selectedEvent}
        mapLoaded={mapLoaded}
      />
      <ContinentOutlineOverlay
        mapRef={mapRef}
        containerRef={containerRef}
        selectedContinent={selectedContinent}
        worldGeoJSON={worldGeoJSON}
        mapLoaded={mapLoaded}
      />
      <SelectedDotOverlay
        mapRef={mapRef}
        containerRef={containerRef}
        selectedEvent={selectedEvent}
        mapLoaded={mapLoaded}
      />
      {showNoClustersHint && (
        <div
          className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded bg-[rgba(0,20,15,0.85)] px-3 py-1.5 text-xs text-[rgba(0,255,156,0.9)] border border-[rgba(0,255,156,0.25)]"
          aria-live="polite"
        >
          No cluster groups at current zoom
        </div>
      )}
    </div>
  )
}
