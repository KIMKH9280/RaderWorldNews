import type { NormalizedNewsCandidate } from '../types.js'
import type { IRealNewsProvider } from './types.js'

const NEWSAPI_BASE = 'https://newsapi.org/v2/everything'
const PAGE_SIZE = 10

const NEWS_API_QUERIES = [
  { q: 'war conflict military', category: 'Conflict' },
  { q: 'earthquake flood disaster', category: 'Disaster' },
  { q: 'election politics government', category: 'Politics' },
  { q: 'economy sanctions trade', category: 'Economy' },
  { q: 'protest riot demonstration', category: 'Conflict' },
  { q: 'diplomacy summit treaty', category: 'Politics' },
]

type NewsApiArticle = {
  title?: string
  url?: string
  publishedAt?: string
  description?: string
  content?: string
  source?: { id?: string; name?: string }
  author?: string
}

type NewsApiResponse = {
  status?: string
  articles?: NewsApiArticle[]
}

export type CandidateWithHint = NormalizedNewsCandidate & { categoryHint?: string }

function parseDate(s: string | undefined): string {
  if (!s) return new Date().toISOString()
  try {
    const d = new Date(s)
    return Number.isFinite(d.getTime()) ? d.toISOString() : new Date().toISOString()
  } catch {
    return new Date().toISOString()
  }
}

function toCandidate(article: NewsApiArticle, categoryHint: string): CandidateWithHint | null {
  const title = article.title?.trim()
  if (!title || title === '[Removed]') return null
  if (title.split(/\s+/).filter(Boolean).length < 5) return null
  const source = article.source?.name ?? article.source?.id ?? 'NewsAPI'
  return {
    title: title.slice(0, 300),
    source,
    url: article.url?.trim(),
    publishedAt: parseDate(article.publishedAt),
    description: (article.description || article.content)?.trim()?.slice(0, 500),
    categoryHint,
  }
}

async function fetchOneQuery(
  query: string,
  category: string,
  apiKey: string,
  from: string
): Promise<CandidateWithHint[]> {
  const params = new URLSearchParams({
    q: query,
    language: 'en',
    pageSize: String(PAGE_SIZE),
    sortBy: 'publishedAt',
    from,
    apiKey,
  })
  const url = `${NEWSAPI_BASE}?${params.toString()}`
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000) })
  if (!res.ok) throw new Error(`NewsAPI error: ${res.status}`)
  const data = (await res.json()) as NewsApiResponse
  if (data.status === 'error') throw new Error('NewsAPI returned error')
  const articles = data.articles ?? []
  const out: CandidateWithHint[] = []
  for (const a of articles) {
    const c = toCandidate(a, category)
    if (c) out.push(c)
  }
  return out
}

/** URL 기준 dedup, 첫 번째 발생 유지 */
function dedupeByUrl(candidates: CandidateWithHint[]): CandidateWithHint[] {
  const seen = new Set<string>()
  const out: CandidateWithHint[] = []
  for (const c of candidates) {
    const u = c.url?.trim()
    if (u && seen.has(u)) continue
    if (u) seen.add(u)
    out.push(c)
  }
  return out
}

export async function fetchNewsApiCandidates(apiKey: string): Promise<CandidateWithHint[]> {
  const from = new Date(Date.now() - 86400000).toISOString()
  const results = await Promise.all(
    NEWS_API_QUERIES.map(({ q, category }) =>
      fetchOneQuery(q, category, apiKey, from).catch(() => [] as CandidateWithHint[])
    )
  )
  const combined = results.flat()
  return dedupeByUrl(combined)
}

export function createNewsApiProvider(apiKey: string): IRealNewsProvider {
  return {
    async getCandidates() {
      return fetchNewsApiCandidates(apiKey)
    },
  }
}
