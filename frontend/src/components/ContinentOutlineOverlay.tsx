import { useEffect, useState } from 'react'
import type { Map as MapLibreMap } from 'maplibre-gl'
import type { Continent } from '@/types/continent'
import type { WorldFeature, WorldFeatureCollection } from '@/data/worldGeoJSON'

type Props = {
  mapRef: React.RefObject<MapLibreMap | null>
  containerRef: React.RefObject<HTMLDivElement | null>
  selectedContinent: Continent | null
  worldGeoJSON: WorldFeatureCollection | null
  mapLoaded: boolean
}

/** Project polygon ring [lng, lat][] to SVG path d in screen space. */
function ringToPathD(map: MapLibreMap, ring: number[][]): string {
  if (ring.length < 2) return ''
  const points = ring.map(([lng, lat]) => {
    const p = map.project([lng, lat])
    return [p.x, p.y] as [number, number]
  })
  const [first, ...rest] = points
  return `M ${first[0]} ${first[1]} L ${rest.map(([x, y]) => `${x} ${y}`).join(' L ')} Z`
}

/** Collect all outer rings from a feature (Polygon or MultiPolygon). */
function getRings(feature: WorldFeature): number[][][] {
  const g = feature.geometry
  if (g.type === 'Polygon') return [g.coordinates[0]]
  return g.coordinates.map((poly) => poly[0])
}

export function ContinentOutlineOverlay({
  mapRef,
  containerRef,
  selectedContinent,
  worldGeoJSON,
  mapLoaded,
}: Props) {
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [paths, setPaths] = useState<string[]>([])

  const continentFeatures = worldGeoJSON?.features.filter((f) => f.properties?.continent === selectedContinent) ?? []

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      setSize({ width: el.clientWidth, height: el.clientHeight })
    })
    ro.observe(el)
    setSize({ width: el.clientWidth, height: el.clientHeight })
    return () => ro.disconnect()
  }, [containerRef])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapLoaded || !selectedContinent || continentFeatures.length === 0) {
      setPaths([])
      return
    }
    const allRings: number[][][] = []
    continentFeatures.forEach((f) => allRings.push(...getRings(f)))
    const update = () => {
      setPaths(allRings.map((ring) => ringToPathD(map, ring)))
    }
    update()
    map.on('move', update)
    map.on('moveend', update)
    map.on('zoomend', update)
    return () => {
      map.off('move', update)
      map.off('moveend', update)
      map.off('zoomend', update)
    }
  }, [mapRef, mapLoaded, selectedContinent, worldGeoJSON])

  if (!selectedContinent || paths.length === 0 || size.width < 10 || size.height < 10) return null

  return (
    <svg
      className="pointer-events-none absolute inset-0 z-[11] h-full w-full"
      width={size.width}
      height={size.height}
      viewBox={`0 0 ${size.width} ${size.height}`}
      preserveAspectRatio="none"
      aria-hidden
    >
      {paths.map((d, i) => (
        <path
          key={i}
          d={d}
          className="continent-outline-selected"
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  )
}
