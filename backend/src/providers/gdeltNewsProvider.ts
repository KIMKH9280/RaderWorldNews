import type { NormalizedNewsCandidate } from '../types.js'

const GDELT_DOC_URL = 'https://api.gdeltproject.org/api/v2/doc/doc'
const PER_QUERY_MAX = 20

const QUERIES = [
  { q: 'war conflict military attack', category: 'Conflict' },
  { q: 'earthquake flood hurricane disaster', category: 'Disaster' },
  { q: 'election president government politics', category: 'Politics' },
  { q: 'economy trade sanctions inflation', category: 'Economy' },
  { q: 'cyber hack technology AI', category: 'Technology' },
  { q: 'protest demonstration riot', category: 'Conflict' },
  { q: 'diplomacy summit treaty agreement', category: 'Politics' },
]

/** GDELT DOC 2.0 API can return JSONFeed-style items. */
type GDELTItem = {
  title?: string
  url?: string
  date_published?: string
  date_modifier?: string
  seendate?: string
  language?: string
  sourcecountry?: string
  content_text?: string
  summary?: string
  source?: string
  domain?: string
}

type GDELTResponse = {
  articles?: GDELTItem[]
  items?: GDELTItem[]
}

function parseDate(s: string | undefined): string {
  if (!s) return new Date().toISOString()
  try {
    const d = new Date(s)
    return Number.isFinite(d.getTime()) ? d.toISOString() : new Date().toISOString()
  } catch {
    return new Date().toISOString()
  }
}

/** Candidate with optional category hint for pipeline (categoryHint not on NormalizedNewsCandidate type but passed at runtime). */
type CandidateWithHint = NormalizedNewsCandidate & { categoryHint?: string }

function toCandidate(
  item: GDELTItem,
  categoryHint: string
): CandidateWithHint | null {
  if (item.language && item.language !== 'English' && item.language !== '') return null
  const title = item.title?.trim() || item.summary?.trim()
  if (!title) return null
  if (title.split(/\s+/).filter(Boolean).length < 5) return null
  const source = item.source || item.domain || 'GDELT'
  const candidate: CandidateWithHint = {
    title: title.slice(0, 300),
    source,
    url: item.url?.trim(),
    publishedAt: parseDate(item.date_published || item.seendate || item.date_modifier),
    description: (item.content_text || item.summary)?.trim()?.slice(0, 500),
    categoryHint,
  }
  return candidate
}

async function fetchOneQuery(
  query: string,
  category: string
): Promise<CandidateWithHint[]> {
  const timespan = '1d'
  const url = `${GDELT_DOC_URL}?query=${encodeURIComponent(query)}&format=json&maxrecords=${PER_QUERY_MAX}&timespan=${timespan}&sort=DateDesc`
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000) })
  if (!res.ok) throw new Error(`GDELT API error: ${res.status}`)
  const data = (await res.json()) as GDELTResponse & {
    article?: GDELTItem[]
    results?: GDELTItem[]
  }
  const items =
    data.articles ??
    data.items ??
    data.article ??
    data.results ??
    (Array.isArray(data) ? (data as GDELTItem[]) : [])
  const out: CandidateWithHint[] = []
  for (let i = 0; i < items.length; i++) {
    const c = toCandidate(items[i], category)
    if (c) out.push(c)
  }
  return out
}

/** Deduplicate by URL; first occurrence wins. */
function dedupeByUrl(candidates: CandidateWithHint[]): CandidateWithHint[] {
  const seen = new Set<string>()
  const out: CandidateWithHint[] = []
  for (const c of candidates) {
    const url = (c.url || '').trim()
    const key = url || `${c.source}|${c.title}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push(c)
  }
  return out
}

export async function fetchGdeltCandidates(): Promise<NormalizedNewsCandidate[]> {
  const results = await Promise.all(
    QUERIES.map(({ q, category }) =>
      fetchOneQuery(q, category).catch(() => [] as CandidateWithHint[])
    )
  )
  const merged = results.flat()
  const deduped = dedupeByUrl(merged)
  return deduped as NormalizedNewsCandidate[]
}

export const gdeltNewsProvider: import('./types.js').IRealNewsProvider = {
  getCandidates: fetchGdeltCandidates,
}
