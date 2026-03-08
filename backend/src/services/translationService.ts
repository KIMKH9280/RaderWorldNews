/**
 * Google Cloud Translation API integration.
 * On-demand translation with caching; graceful failure when not configured.
 */
import { createRequire } from 'node:module'
import path from 'node:path'
import { config, isTranslationConfigured } from '../config.js'
import { logger } from './logger.js'

const require = createRequire(import.meta.url)

export type TranslationResult = {
  translatedTitle: string
  translatedSummary: string
  detectedLanguage?: string
  translationStatus: 'success' | 'error'
  errorMessage?: string
}

type CacheEntry = {
  result: TranslationResult
  cachedAt: number
}

const CACHE_TTL_MS = 60 * 60 * 1000 // 1 hour
const cache = new Map<string, CacheEntry>()

function cacheKey(eventId: string, title: string, summary: string): string {
  return `${eventId}:${title}:${summary ?? ''}`
}

function getCached(key: string): TranslationResult | null {
  const entry = cache.get(key)
  if (!entry) return null
  if (Date.now() - entry.cachedAt > CACHE_TTL_MS) {
    cache.delete(key)
    return null
  }
  return entry.result
}

function setCached(key: string, result: TranslationResult): void {
  cache.set(key, { result, cachedAt: Date.now() })
}

let translateClient: import('@google-cloud/translate').v2.Translate | null = null
let clientInitPromise: Promise<import('@google-cloud/translate').v2.Translate | null> | null = null

async function getClient(): Promise<import('@google-cloud/translate').v2.Translate | null> {
  if (translateClient !== null) return translateClient
  if (!isTranslationConfigured()) return null
  if (clientInitPromise) return clientInitPromise
  clientInitPromise = (async () => {
    try {
      const mod = require('@google-cloud/translate') as { v2: { Translate: new (o: unknown) => import('@google-cloud/translate').v2.Translate } }
      const { Translate } = mod.v2
      const options: { projectId?: string; keyFilename?: string } = {}
      if (config.translationProjectId.length > 0) {
        options.projectId = config.translationProjectId
      }
      if (config.translationCredentialsPath.length > 0) {
        options.keyFilename = path.resolve(config.translationCredentialsPath)
      }
      translateClient = new Translate(options)
      logger.info('translation', 'Google Cloud Translation client initialized', {
        projectId: config.translationProjectId || '(from key file)',
        targetLanguage: config.translationTargetLanguage,
      })
      return translateClient
    } catch (e) {
      logger.error('translation', 'Failed to initialize Translation client', {
        error: e instanceof Error ? e.message : String(e),
      })
      return null
    }
  })()
  return clientInitPromise
}

/**
 * Translate a single text string. Returns original if translation fails or is disabled.
 */
async function translateOne(
  client: import('@google-cloud/translate').v2.Translate,
  text: string,
  targetLang: string
): Promise<{ text: string; detectedLang?: string }> {
  if (!text || !text.trim()) return { text: '' }
  const [translation, response] = await client.translate(text, targetLang)
  const detectedLang = (response as { data?: { translations?: Array<{ detectedSourceLanguage?: string }> } })?.data?.translations?.[0]?.detectedSourceLanguage
  const out = Array.isArray(translation) ? translation[0] : translation
  return { text: typeof out === 'string' ? out : String(out ?? ''), detectedLang }
}

/**
 * Translate event title and summary to the configured target language.
 * Uses cache by eventId+title+summary. Returns cached result when available.
 */
export async function translateEvent(
  eventId: string,
  title: string,
  summary: string | undefined
): Promise<TranslationResult> {
  const key = cacheKey(eventId, title, summary ?? '')
  const cached = getCached(key)
  if (cached) return cached

  const client = await getClient()
  if (!client) {
    const fallback: TranslationResult = {
      translatedTitle: title,
      translatedSummary: summary ?? '',
      translationStatus: 'error',
      errorMessage: 'Translation not configured',
    }
    return fallback
  }

  const targetLang = config.translationTargetLanguage

  try {
    const [titleResult, summaryResult] = await Promise.all([
      translateOne(client, title, targetLang),
      summary && summary.trim()
        ? translateOne(client, summary.trim(), targetLang)
        : Promise.resolve({ text: '', detectedLang: undefined }),
    ])

    const result: TranslationResult = {
      translatedTitle: titleResult.text || title,
      translatedSummary: summaryResult.text ?? summary ?? '',
      detectedLanguage: titleResult.detectedLang ?? summaryResult.detectedLang,
      translationStatus: 'success',
    }
    setCached(key, result)
    return result
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    logger.error('translation', 'Translate API error', { eventId, error: message })
    const fallback: TranslationResult = {
      translatedTitle: title,
      translatedSummary: summary ?? '',
      translationStatus: 'error',
      errorMessage: message,
    }
    return fallback
  }
}

/** Cache for single-text translation (e.g. operational summary). Key = input text, TTL 1h */
const textCache = new Map<string, { translated: string; cachedAt: number }>()
const TEXT_CACHE_TTL_MS = CACHE_TTL_MS

export type TranslateTextResult = {
  translatedText: string
  translationStatus: 'success' | 'error'
  errorMessage?: string
}

/**
 * Translate a single text (e.g. operational summary). Uses same target language and cache.
 */
export async function translateText(text: string): Promise<TranslateTextResult> {
  const trimmed = text?.trim()
  if (!trimmed) {
    return { translatedText: '', translationStatus: 'success' }
  }
  const cached = textCache.get(trimmed)
  if (cached && Date.now() - cached.cachedAt < TEXT_CACHE_TTL_MS) {
    return { translatedText: cached.translated, translationStatus: 'success' }
  }

  const client = await getClient()
  if (!client) {
    return {
      translatedText: trimmed,
      translationStatus: 'error',
      errorMessage: 'Translation not configured',
    }
  }

  try {
    const { text: translated } = await translateOne(client, trimmed, config.translationTargetLanguage)
    const out = translated || trimmed
    textCache.set(trimmed, { translated: out, cachedAt: Date.now() })
    return { translatedText: out, translationStatus: 'success' }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    logger.error('translation', 'translateText error', { error: msg })
    return {
      translatedText: trimmed,
      translationStatus: 'error',
      errorMessage: msg,
    }
  }
}
