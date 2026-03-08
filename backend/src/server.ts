import http from 'http'
import express from 'express'
import { config, isRealProvider, isNewsApiConfigured, isTranslationConfigured } from './config.js'
import {
  initEventService,
  getInitialEvents,
  registerBroadcast,
  getRecentCacheSize,
} from './services/eventService.js'
import { getMetrics } from './services/metricsService.js'
import { translateEvent, translateText } from './services/translationService.js'
import { getOperationalSummary } from './services/summaryService.js'
import { logger } from './services/logger.js'
import { mockNewsProvider } from './providers/mockNewsProvider.js'
import { gdeltNewsProvider } from './providers/gdeltNewsProvider.js'
import { attachWebSocketServer } from './websocket.js'

function selectProvider(): import('./providers/types.js').INewsEventProvider | import('./providers/types.js').IRealNewsProvider {
  switch (config.newsProvider) {
    case 'gdelt':
    case 'newsapi':
      logger.info('server', 'Real mode: GDELT + NewsAPI (if key set)', {
        newsApiKeySet: config.newsApiKey.length > 0,
      })
      return gdeltNewsProvider
    default:
      logger.info('server', 'Using mock provider', { provider: 'mock' })
      return mockNewsProvider
  }
}

const provider = selectProvider()
initEventService(provider)

const app = express()
app.use(express.json({ limit: '64kb' }))

app.get('/health', (_req, res) => {
  const cacheSize = getRecentCacheSize()
  res.json({
    status: 'ok',
    service: 'global-news-radar-backend',
    provider: config.newsProvider,
    cacheSize,
    apiKeys: {
      newsApi: isNewsApiConfigured(),
      translation: isTranslationConfigured(),
      openai: config.openaiApiKey.length > 0,
    },
  })
})

// GET /stats — full cache only; no query params (startTime/endTime/timeWindow not used).
app.get('/stats', (_req, res) => {
  try {
    const cacheSize = getRecentCacheSize()
    const metrics = getMetrics(typeof cacheSize === 'number' && Number.isFinite(cacheSize) ? cacheSize : 0)
    res.json(metrics)
  } catch (e) {
    console.error('[GET /stats]', e)
    logger.error('server', 'stats error', { error: e instanceof Error ? e.message : String(e) })
    res.status(500).json({ error: 'Failed to get stats' })
  }
})

app.get('/events', async (_req, res) => {
  try {
    const events = await getInitialEvents()
    res.json(events)
  } catch (e) {
    logger.error('server', 'events error', { error: e instanceof Error ? e.message : String(e) })
    res.status(500).json({ error: 'Failed to load events' })
  }
})

app.get('/event-summary', async (req, res) => {
  try {
    const eventId = req.query.eventId as string
    if (!eventId?.trim()) {
      res.status(400).json({ error: 'Missing eventId' })
      return
    }
    const events = await getInitialEvents()
    const event = events.find((e) => e.id === eventId)
    if (!event) {
      res.status(404).json({ error: 'Event not found' })
      return
    }
    const result = await getOperationalSummary(eventId, event, events)
    res.json(result)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    logger.error('server', 'event-summary error', { error: msg })
    res.status(500).json({ error: msg })
  }
})

app.post('/translate-text', async (req, res) => {
  try {
    const { text } = req.body as { text?: string }
    if (typeof text !== 'string') {
      res.status(400).json({ translationStatus: 'error', errorMessage: 'Missing text' })
      return
    }
    const result = await translateText(text)
    res.json(result)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    logger.error('server', 'translate-text error', { error: msg })
    res.status(500).json({ translationStatus: 'error', errorMessage: msg })
  }
})

app.post('/translate', async (req, res) => {
  try {
    const { eventId, title, summary } = req.body as { eventId?: string; title?: string; summary?: string }
    if (!eventId || typeof title !== 'string') {
      res.status(400).json({
        translationStatus: 'error',
        errorMessage: 'Missing eventId or title',
      })
      return
    }
    const result = await translateEvent(eventId, title, summary ?? undefined)
    if (result.translationStatus === 'error' && result.errorMessage) {
      logger.warn('server', 'Translation returned error', { eventId, errorMessage: result.errorMessage })
    }
    res.json(result)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    logger.error('server', 'translate error', { error: msg })
    res.status(500).json({
      translationStatus: 'error',
      errorMessage: msg,
    })
  }
})

const server = http.createServer(app)
attachWebSocketServer(server, registerBroadcast)

server.listen(config.port, () => {
  logger.info('server', 'Backend started', {
    port: config.port,
    provider: config.newsProvider,
    translationConfigured: isTranslationConfigured(),
    ...(isRealProvider() ? { pollIntervalMs: config.pollIntervalMs } : {}),
  })
})
