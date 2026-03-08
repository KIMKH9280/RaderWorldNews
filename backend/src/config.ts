/**
 * Backend configuration from environment variables.
 * Do not hardcode secrets.
 */
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import dotenv from 'dotenv'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const cwd = process.cwd()
// backend/.env must win for translation; load it last so it overrides
const envPaths = [
  path.resolve(cwd, '.env'),
  path.resolve(cwd, 'backend', '.env'),
  path.resolve(__dirname, '..', '.env'),
]
for (const p of envPaths) {
  if (fs.existsSync(p)) {
    dotenv.config({ path: p, override: true })
  }
}

export type NewsProviderType = 'mock' | 'gdelt' | 'newsapi'

function envStr(key: string, defaultValue: string): string {
  let v = process.env[key]
  if (typeof v !== 'string' || !v.trim()) return defaultValue
  v = v.trim()
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
    v = v.slice(1, -1).trim()
  }
  return v
}

function envNum(key: string, defaultValue: number): number {
  const v = process.env[key]
  if (v === undefined || v === '') return defaultValue
  const n = Number(v)
  return Number.isFinite(n) ? n : defaultValue
}

/** Defaults for performance tuning. All limits are configurable via env. */
export const config = {
  port: envNum('PORT', 3000),
  newsProvider: envStr('NEWS_PROVIDER', 'mock') as NewsProviderType,
  pollIntervalMs: envNum('POLL_INTERVAL_MS', 60_000),
  newsApiKey: envStr('NEWSAPI_KEY', ''),
  /** Max events kept in memory for REST, dedup, and broadcast. */
  maxRecentEvents: envNum('MAX_RECENT_EVENTS', 500),
  /** Optional: drop events older than this (ms). 0 = no time-based trim. */
  eventRetentionMs: envNum('EVENT_RETENTION_MS', 0),
  /** Google Cloud Translation: project ID (optional). */
  translationProjectId: envStr('GOOGLE_CLOUD_PROJECT', ''),
  /** Path to service account JSON key file (optional). Uses GOOGLE_APPLICATION_CREDENTIALS. */
  translationCredentialsPath: envStr('GOOGLE_APPLICATION_CREDENTIALS', ''),
  /** Target language code for translation (default: Korean). */
  translationTargetLanguage: envStr('TRANSLATION_TARGET_LANGUAGE', 'ko'),
  /** OpenAI API key for operational summary generation (optional). */
  openaiApiKey: envStr('OPENAI_API_KEY', ''),
}

export function isRealProvider(): boolean {
  return config.newsProvider === 'gdelt' || config.newsProvider === 'newsapi'
}

export function isNewsApiConfigured(): boolean {
  return config.newsProvider === 'newsapi' && config.newsApiKey.length > 0
}

export function isTranslationConfigured(): boolean {
  return (
    config.translationProjectId.length > 0 || config.translationCredentialsPath.length > 0
  )
}
