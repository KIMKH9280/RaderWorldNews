import type { NormalizedNewsCandidate } from '../types.js'

export const DASHBOARD_CATEGORIES = [
  'Politics',
  'Economy',
  'Conflict',
  'Disaster',
  'Technology',
] as const

export type DashboardCategory = (typeof DASHBOARD_CATEGORIES)[number]

const FALLBACK_CATEGORY: DashboardCategory = 'Politics'

/** Keyword sets per category (lowercase). */
const KEYWORDS: Record<DashboardCategory, string[]> = {
  Politics: [
    'election', 'vote', 'parliament', 'senate', 'president', 'minister', 'government',
    'policy', 'law', 'legislation', 'democracy', 'republic', 'congress',
  ],
  Economy: [
    'market', 'stock', 'inflation', 'gdp', 'bank', 'interest rate', 'trade',
    'employment', 'recession', 'currency', 'fed', 'central bank', 'economy',
  ],
  Conflict: [
    'war', 'military', 'attack', 'invasion', 'troops', 'ceasefire', 'conflict',
    'tension', 'strike', 'defense', 'nato', 'army',
  ],
  Disaster: [
    'earthquake', 'flood', 'hurricane', 'disaster', 'emergency', 'evacuation',
    'wildfire', 'storm', 'rescue', 'damage', 'casualty',
  ],
  Technology: [
    'tech', 'ai', 'software', 'digital', 'internet', 'cyber', 'data',
    'innovation', 'startup', 'apple', 'google', 'microsoft', 'satellite',
  ],
}

function extractSearchText(c: NormalizedNewsCandidate): string {
  const parts = [c.title, c.description].filter(Boolean) as string[]
  return parts.join(' ').toLowerCase()
}

/**
 * Map candidate to one of the dashboard categories using keyword matching.
 */
export function mapCategory(candidate: NormalizedNewsCandidate): DashboardCategory {
  const text = extractSearchText(candidate)
  let best: DashboardCategory = FALLBACK_CATEGORY
  let bestCount = 0

  for (const [cat, words] of Object.entries(KEYWORDS) as [DashboardCategory, string[]][]) {
    let count = 0
    for (const w of words) {
      if (text.includes(w)) count++
    }
    if (count > bestCount) {
      bestCount = count
      best = cat
    }
  }

  return best
}
