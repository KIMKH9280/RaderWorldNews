import { useEffect, useState } from 'react'
import type { Map as MapLibreMap } from 'maplibre-gl'
import type { NewsEvent } from '@/types/news'

const DOT_R = 8
const RIPPLE_R = 18

type Props = {
  mapRef: React.RefObject<MapLibreMap | null>
  containerRef: React.RefObject<HTMLDivElement | null>
  selectedEvent: NewsEvent | null
  mapLoaded: boolean
}

export function SelectedDotOverlay({
  mapRef,
  containerRef,
  selectedEvent,
  mapLoaded,
}: Props) {
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [point, setPoint] = useState<{ x: number; y: number } | null>(null)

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
    if (!map || !mapLoaded || !selectedEvent) {
      setPoint(null)
      return
    }
    const update = () => {
      const p = map.project([selectedEvent.lng, selectedEvent.lat])
      setPoint({ x: p.x, y: p.y })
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
  }, [mapRef, mapLoaded, selectedEvent])

  if (!selectedEvent || !point || size.width < 10 || size.height < 10) return null

  return (
    <svg
      className="pointer-events-none absolute inset-0 z-[12] h-full w-full"
      width={size.width}
      height={size.height}
      viewBox={`0 0 ${size.width} ${size.height}`}
      preserveAspectRatio="none"
      aria-hidden
    >
      <g transform={`translate(${point.x}, ${point.y})`}>
        <circle className="dot ripple" r={RIPPLE_R} />
        <circle className="dot selected" r={DOT_R} />
      </g>
    </svg>
  )
}
