import type { NormalizedNewsCandidate, RelatedLocation } from '../types.js'
import type { GeoConfidence } from '../types.js'
import { assignContinent } from './continentResolver.js'

type Resolved = {
  lat: number
  lng: number
  locationName?: string
  geoConfidence: GeoConfidence
}

type LocationMapEntry = { keywords: string[]; lat: number; lng: number; name: string; countryCode: string }

const LOCATION_MAP: LocationMapEntry[] = [
  { keywords: ['ukraine', 'kyiv', 'kiev', 'zelenskyy'], lat: 50.45, lng: 30.52, name: 'ukraine', countryCode: 'UA' },
  { keywords: ['russia', 'moscow', 'kremlin', 'putin', 'russian'], lat: 55.75, lng: 37.62, name: 'russia', countryCode: 'RU' },
  { keywords: ['israel', 'tel aviv', 'netanyahu'], lat: 31.77, lng: 35.22, name: 'israel', countryCode: 'IL' },
  { keywords: ['gaza', 'hamas', 'palestinian', 'west bank'], lat: 31.35, lng: 34.31, name: 'gaza', countryCode: 'PS' },
  { keywords: ['iran', 'tehran', 'khamenei'], lat: 35.69, lng: 51.39, name: 'iran', countryCode: 'IR' },
  { keywords: ['china', 'beijing', 'xi jinping', 'chinese'], lat: 39.90, lng: 116.41, name: 'china', countryCode: 'CN' },
  { keywords: ['taiwan', 'taipei'], lat: 25.03, lng: 121.57, name: 'taiwan', countryCode: 'TW' },
  { keywords: ['north korea', 'pyongyang', 'kim jong', 'n. korea', 'n korea', 'dprk', 'kim jong-un', 'kim jong un', 'n . korea', 'n.korea', 'north korean'], lat: 39.02, lng: 125.75, name: 'north korea', countryCode: 'KP' },
  { keywords: ['south korea', 'seoul', 'korean', 'korea times', 'koreatimes'], lat: 37.57, lng: 126.98, name: 'south korea', countryCode: 'KR' },
  { keywords: ['usa', 'united states', 'washington', 'white house', 'congress', 'biden', 'american', 'lapd', 'ice'], lat: 38.90, lng: -77.04, name: 'usa', countryCode: 'US' },
  { keywords: ['uk', 'britain', 'london', 'england', 'british', 'yvette cooper', 'united kingdom', 'keir starmer', 'sunak'], lat: 51.51, lng: -0.13, name: 'uk', countryCode: 'GB' },
  { keywords: ['france', 'paris', 'french', 'macron'], lat: 48.86, lng: 2.35, name: 'france', countryCode: 'FR' },
  { keywords: ['germany', 'berlin', 'german', 'merkel', 'scholz'], lat: 52.52, lng: 13.40, name: 'germany', countryCode: 'DE' },
  { keywords: ['japan', 'tokyo', 'japanese'], lat: 35.68, lng: 139.69, name: 'japan', countryCode: 'JP' },
  { keywords: ['india', 'delhi', 'mumbai', 'modi', 'indian'], lat: 28.61, lng: 77.21, name: 'india', countryCode: 'IN' },
  { keywords: ['pakistan', 'islamabad', 'karachi'], lat: 33.72, lng: 73.06, name: 'pakistan', countryCode: 'PK' },
  { keywords: ['syria', 'damascus', 'syrian'], lat: 33.51, lng: 36.29, name: 'syria', countryCode: 'SY' },
  { keywords: ['sudan', 'khartoum'], lat: 15.55, lng: 32.53, name: 'sudan', countryCode: 'SD' },
  { keywords: ['ethiopia', 'addis ababa'], lat: 9.03, lng: 38.74, name: 'ethiopia', countryCode: 'ET' },
  { keywords: ['myanmar', 'burma', 'rangoon', 'naypyidaw'], lat: 19.74, lng: 96.08, name: 'myanmar', countryCode: 'MM' },
  { keywords: ['albania', 'tirana', 'albanian'], lat: 41.33, lng: 19.83, name: 'albania', countryCode: 'AL' },
  { keywords: ['venezuela', 'caracas'], lat: 10.48, lng: -66.88, name: 'venezuela', countryCode: 'VE' },
  { keywords: ['mexico', 'mexico city'], lat: 19.43, lng: -99.13, name: 'mexico', countryCode: 'MX' },
  { keywords: ['brazil', 'brasilia', 'sao paulo'], lat: -15.78, lng: -47.93, name: 'brazil', countryCode: 'BR' },
  { keywords: ['turkey', 'ankara', 'istanbul', 'erdogan'], lat: 39.93, lng: 32.86, name: 'turkey', countryCode: 'TR' },
  { keywords: ['saudi arabia', 'riyadh', 'mbs'], lat: 24.69, lng: 46.72, name: 'saudi arabia', countryCode: 'SA' },
  { keywords: ['afghanistan', 'kabul', 'taliban'], lat: 34.53, lng: 69.17, name: 'afghanistan', countryCode: 'AF' },
  { keywords: ['iraq', 'baghdad'], lat: 33.34, lng: 44.40, name: 'iraq', countryCode: 'IQ' },
  { keywords: ['libya', 'tripoli'], lat: 32.90, lng: 13.18, name: 'libya', countryCode: 'LY' },
  { keywords: ['somalia', 'mogadishu'], lat: 2.05, lng: 45.34, name: 'somalia', countryCode: 'SO' },
  { keywords: ['haiti', 'port-au-prince'], lat: 18.54, lng: -72.34, name: 'haiti', countryCode: 'HT' },
  { keywords: ['un', 'united nations', 'nato', 'ipcc', 'climate'], lat: 40.75, lng: -73.98, name: 'un/nato', countryCode: 'UN' },
  { keywords: ['central asia', 'kazakhstan', 'uzbekistan'], lat: 43.0, lng: 59.0, name: 'central asia', countryCode: 'KZ' },
]

/** Continent fallback centers [lng, lat] for when no coords/location hint. */
const CONTINENT_FALLBACK: [number, number][] = [
  [-95, 40],
  [15, 52],
  [100, 35],
  [20, 0],
  [135, -25],
]

/** Find first LOCATION_MAP entry whose any keyword appears in text. Title first; only if no title match, check description. */
function extractLocationFromText(
  title: string,
  description: string | undefined
): { locationName: string; lng: number; lat: number } | null {
  const titleLower = (title || '').toLowerCase()
  const descLower = (description || '').toLowerCase()

  for (const entry of LOCATION_MAP) {
    const hasMatch = entry.keywords.some((kw) => titleLower.includes(kw.toLowerCase()))
    if (hasMatch) return { locationName: entry.name, lat: entry.lat, lng: entry.lng }
  }
  for (const entry of LOCATION_MAP) {
    const hasMatch = entry.keywords.some((kw) => descLower.includes(kw.toLowerCase()))
    if (hasMatch) return { locationName: entry.name, lat: entry.lat, lng: entry.lng }
  }
  return null
}

const MAX_RELATED = 3

/**
 * Extract up to 3 related countries/regions from title + description.
 * Title matches first, then description; dedupe by name; max 3.
 */
export function extractRelatedCountries(title: string, description?: string): RelatedLocation[] {
  const titleLower = (title || '').toLowerCase()
  const descLower = (description || '').toLowerCase()
  const seen = new Set<string>()
  const out: RelatedLocation[] = []

  function add(entry: LocationMapEntry) {
    if (seen.has(entry.name) || out.length >= MAX_RELATED) return
    seen.add(entry.name)
    out.push({
      name: entry.name,
      countryCode: entry.countryCode,
      lat: entry.lat,
      lng: entry.lng,
    })
  }

  for (const entry of LOCATION_MAP) {
    if (entry.keywords.some((kw) => titleLower.includes(kw.toLowerCase()))) add(entry)
  }
  for (const entry of LOCATION_MAP) {
    if (entry.keywords.some((kw) => descLower.includes(kw.toLowerCase()))) add(entry)
  }
  return out
}

/** Simple city/region name to [lng, lat]. Used when candidate has locationHint. */
const LOCATION_LOOKUP: Record<string, [number, number]> = {
  washington: [-77.0369, 38.9072],
  newyork: [-74.006, 40.7128],
  london: [-0.1278, 51.5074],
  paris: [2.3522, 48.8566],
  berlin: [13.405, 52.52],
  brussels: [4.3517, 50.8503],
  moscow: [37.6173, 55.7558],
  tokyo: [139.6503, 35.6762],
  beijing: [116.4074, 39.9042],
  delhi: [77.209, 28.6139],
  sydney: [151.2093, -33.8688],
  canberra: [149.1300, -35.2809],
  ottawa: [-75.6972, 45.4215],
  brasilia: [-47.8825, -15.7942],
  nairobi: [36.8219, -1.2921],
  lagos: [3.3792, 6.5244],
  cairo: [31.2357, 30.0444],
  johannesburg: [28.0473, -26.2041],
}

function normalizeLocationHint(hint: string): string {
  return hint
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim()
}

function lookupByHint(hint: string): [number, number] | null {
  const key = normalizeLocationHint(hint)
  for (const [name, coords] of Object.entries(LOCATION_LOOKUP)) {
    if (key.includes(name) || name.includes(key)) return coords
  }
  return null
}

/**
 * Resolve lat/lng for a candidate. Uses coords if present, else LOCATION_MAP from title+description (title first), else locationHint, else continent fallback.
 */
export function resolveLocation(
  candidate: NormalizedNewsCandidate,
  fallbackContinentIndex: number = 0
): Resolved {
  if (
    typeof candidate.lat === 'number' &&
    typeof candidate.lng === 'number' &&
    Number.isFinite(candidate.lat) &&
    Number.isFinite(candidate.lng)
  ) {
    return {
      lat: candidate.lat,
      lng: candidate.lng,
      geoConfidence: 'exact',
    }
  }

  const extracted = extractLocationFromText(
    candidate.title || '',
    candidate.description
  )
  if (extracted) {
    return {
      lng: extracted.lng,
      lat: extracted.lat,
      locationName: extracted.locationName,
      geoConfidence: 'inferred',
    }
  }

  if (candidate.locationHint) {
    const coords = lookupByHint(candidate.locationHint)
    if (coords) {
      return {
        lng: coords[0],
        lat: coords[1],
        locationName: candidate.locationHint,
        geoConfidence: 'approximate',
      }
    }
  }

  const idx = Math.abs(fallbackContinentIndex) % CONTINENT_FALLBACK.length
  const [lng, lat] = CONTINENT_FALLBACK[idx]
  return {
    lng,
    lat,
    geoConfidence: 'continent-fallback',
  }
}

export { assignContinent }
