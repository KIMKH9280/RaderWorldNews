import { useEffect, useState } from 'react'
import type { Map as MapLibreMap } from 'maplibre-gl'
import type { NewsEvent, RelatedLocation } from '@/types/news'

/** Build quadratic Bezier path in screen space — same formula as world-news-radar. */
function buildArcPath(
  from: [number, number],
  to: [number, number]
): string {
  const mx = (from[0] + to[0]) / 2
  const my = (from[1] + to[1]) / 2 - Math.hypot(to[0] - from[0], to[1] - from[1]) * 0.35
  return `M ${from[0]} ${from[1]} Q ${mx} ${my} ${to[0]} ${to[1]}`
}

const ARC_COLOR_MINT = '#00ff9c'
const ARC_COLOR_CONFLICT = '#ef4444'
const STROKE_WIDTH = 1.2

/** 전쟁/분쟁(Conflict)이면 빨강, 아니면 민트 */
function getArcColor(category: string | undefined): string {
  return category === 'Conflict' ? ARC_COLOR_CONFLICT : ARC_COLOR_MINT
}

type Props = {
  mapRef: React.RefObject<MapLibreMap | null>
  containerRef: React.RefObject<HTMLDivElement | null>
  selectedEvent: NewsEvent | null
  mapLoaded: boolean
}

export function RelationshipArcsOverlay({
  mapRef,
  containerRef,
  selectedEvent,
  mapLoaded,
}: Props) {
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [arcs, setArcs] = useState<Array<{ pathD: string; name: string; mx: number; my: number }>>([])

  const related = selectedEvent?.relatedLocations?.slice(0, 3) ?? []
  const hasArcs = related.length >= 2 && mapLoaded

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
    const relatedList = selectedEvent?.relatedLocations?.slice(0, 3) ?? []
    if (!map || !mapLoaded || !selectedEvent || relatedList.length < 2) {
      setArcs([])
      return
    }

    const update = () => {
      const fromPoint = map.project([selectedEvent.lng, selectedEvent.lat])
      const from: [number, number] = [fromPoint.x, fromPoint.y]
      const newArcs = (relatedList as RelatedLocation[]).map((loc) => {
        const toPoint = map.project([loc.lng, loc.lat])
        const to: [number, number] = [toPoint.x, toPoint.y]
        const pathD = buildArcPath(from, to)
        const mx = (from[0] + to[0]) / 2
        const my = (from[1] + to[1]) / 2 - Math.hypot(to[0] - from[0], to[1] - from[1]) * 0.35
        return { pathD, name: loc.name, mx, my }
      })
      setArcs(newArcs)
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
  }, [mapLoaded, selectedEvent])

  if (!hasArcs || size.width < 10 || size.height < 10) return null

  const arcColor = getArcColor(selectedEvent?.category)

  return (
    <svg
      className="pointer-events-none absolute inset-0 z-10 h-full w-full"
      width={size.width}
      height={size.height}
      viewBox={`0 0 ${size.width} ${size.height}`}
      preserveAspectRatio="none"
      aria-hidden
    >
      <g>
        {arcs.map((arc, i) => {
          const pathId = `arc-${i}`
          const sw = STROKE_WIDTH
          return (
            <g key={i}>
              {/* 발광 효과 레이어 (world-news-radar 동일) */}
              <path
                d={arc.pathD}
                fill="none"
                stroke={arcColor}
                strokeWidth={sw * 3}
                strokeOpacity={0.07}
                strokeLinecap="round"
              />
              {/* 메인 호선 + stroke-dashoffset 애니메이션 */}
              <path
                id={pathId}
                d={arc.pathD}
                fill="none"
                stroke={arcColor}
                strokeWidth={sw}
                strokeOpacity={0.55}
                strokeLinecap="round"
                strokeDasharray="4 3"
                title={arc.name}
              >
                <animate
                  attributeName="stroke-dashoffset"
                  from="0"
                  to="-28"
                  dur={`${1.8 + i * 0.3}s`}
                  repeatCount="indefinite"
                />
              </path>
              {/* 이동하는 빛점 (animateMotion + mpath) */}
              <circle r={1.6} fill={arcColor} opacity={0.9}>
                <animateMotion dur={`${2.2 + i * 0.25}s`} repeatCount="indefinite">
                  <mpath href={`#${pathId}`} />
                </animateMotion>
              </circle>
              {/* 관련 지역 라벨 (호선 중간) */}
              <text
                x={arc.mx}
                y={arc.my - 3}
                textAnchor="middle"
                style={{
                  fontSize: '10px',
                  fill: arcColor,
                  opacity: 0.7,
                  pointerEvents: 'none',
                  fontWeight: 600,
                }}
              >
                {arc.name}
              </text>
            </g>
          )
        })}
      </g>
    </svg>
  )
}
