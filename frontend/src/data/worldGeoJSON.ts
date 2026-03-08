import type { Continent } from '@/types/continent'
import { getContinentForCountry } from './countryToContinent'

const WORLD_GEOJSON_URL =
  'https://raw.githubusercontent.com/holtzy/D3-graph-gallery/master/DATA/world.geojson'

export type WorldFeature = {
  type: 'Feature'
  id?: string
  properties: { name: string; continent?: Continent }
  geometry: { type: 'Polygon'; coordinates: number[][][] } | { type: 'MultiPolygon'; coordinates: number[][][][] }
}

export type WorldFeatureCollection = {
  type: 'FeatureCollection'
  features: WorldFeature[]
}

/** Fetch world GeoJSON and add continent to each feature (by country name). Drops features with no continent. */
export async function fetchWorldGeoJSON(): Promise<WorldFeatureCollection> {
  const res = await fetch(WORLD_GEOJSON_URL)
  const data = (await res.json()) as { type: string; features: Array<{ type: string; id?: string; properties?: { name?: string }; geometry: WorldFeature['geometry'] }> }
  const features: WorldFeature[] = []
  data.features.forEach((f, i) => {
    const name = f.properties?.name
    if (!name) return
    const continent = getContinentForCountry(name)
    if (!continent) return
    features.push({
      type: 'Feature',
      id: f.id ?? `country-${i}`,
      properties: { ...f.properties, name, continent },
      geometry: f.geometry,
    })
  })
  return { type: 'FeatureCollection', features }
}
