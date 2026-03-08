import { WebSocketServer } from 'ws'
import type { WebSocket } from 'ws'
import type { NewsEvent } from './types.js'
import { subscribeToNewEvents } from './services/eventService.js'
import { logger } from './services/logger.js'
import { setWsClientCount } from './services/metricsService.js'

export function attachWebSocketServer(
  server: import('http').Server,
  registerBroadcast: (fn: (evt: NewsEvent) => void) => void
): void {
  const wss = new WebSocketServer({ server })

  function updateClientCount(): void {
    const count = wss.clients.size
    setWsClientCount(count)
    logger.info('websocket', 'connection count updated', { connectionCount: count })
  }

  wss.on('connection', (ws: WebSocket) => {
    updateClientCount()
    logger.info('websocket', 'client connected', { connectionCount: wss.clients.size })
    ws.on('close', () => {
      updateClientCount()
      logger.info('websocket', 'client disconnected', { connectionCount: wss.clients.size })
    })
  })

  const broadcast = (payload: NewsEvent) => {
    const raw = JSON.stringify(payload)
    wss.clients.forEach((client) => {
      if (client.readyState === 1) client.send(raw)
    })
  }

  registerBroadcast(broadcast)
  const unsubscribe = subscribeToNewEvents(broadcast)
  server.on('close', () => unsubscribe())
}
