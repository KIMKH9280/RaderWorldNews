import type { Continent } from '@/types/continent'

export type ContinentConfig = {
  id: Continent
  label: string
  bounds: [[number, number], [number, number]]
  color: string
  hoverColor: string
  activeColor: string
}

const bbox = (
  minLng: number,
  minLat: number,
  maxLng: number,
  maxLat: number
): [[number, number], [number, number]] => [[minLng, minLat], [maxLng, maxLat]]

export const CONTINENT_CONFIG: Record<Continent, ContinentConfig> = {
  America: {
    id: 'America',
    label: 'America',
    bounds: bbox(-168, -55, -34, 83),
    color: 'rgba(0, 255, 156, 0.03)',
    hoverColor: 'rgba(0, 255, 156, 0.08)',
    activeColor: 'rgba(0, 255, 156, 0.18)',
  },
  Europe: {
    id: 'Europe',
    label: 'Europe',
    bounds: bbox(-25, 35, 40, 72),
    color: 'rgba(0, 255, 156, 0.03)',
    hoverColor: 'rgba(0, 255, 156, 0.08)',
    activeColor: 'rgba(0, 255, 156, 0.18)',
  },
  Asia: {
    id: 'Asia',
    label: 'Asia',
    bounds: bbox(60, 10, 150, 75),
    color: 'rgba(0, 255, 156, 0.03)',
    hoverColor: 'rgba(0, 255, 156, 0.08)',
    activeColor: 'rgba(0, 255, 156, 0.18)',
  },
  Africa: {
    id: 'Africa',
    label: 'Africa',
    bounds: bbox(-18, -35, 52, 37),
    color: 'rgba(0, 255, 156, 0.03)',
    hoverColor: 'rgba(0, 255, 156, 0.08)',
    activeColor: 'rgba(0, 255, 156, 0.18)',
  },
  Oceania: {
    id: 'Oceania',
    label: 'Oceania',
    bounds: bbox(113, -50, 180, -10),
    color: 'rgba(0, 255, 156, 0.03)',
    hoverColor: 'rgba(0, 255, 156, 0.08)',
    activeColor: 'rgba(0, 255, 156, 0.18)',
  },
}

export function getBoundsForContinent(continent: Continent): [[number, number], [number, number]] {
  return CONTINENT_CONFIG[continent].bounds
}
