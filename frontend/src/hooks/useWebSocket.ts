import { useEffect, useRef, useState } from 'react'
import type { NewsEvent } from '@/types/news'

export type WebSocketStatus = 'connecting' | 'connected' | 'disconnected'

type Options = {
  onMessage?: (data: NewsEvent) => void
  reconnectIntervalMs?: number
}

export function useWebSocket(url: string, options: Options = {}) {
  const { onMessage, reconnectIntervalMs = 3000 } = options
  const [status, setStatus] = useState<WebSocketStatus>('disconnected')
  const [lastMessage, setLastMessage] = useState<NewsEvent | null>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const onMessageRef = useRef(onMessage)
  onMessageRef.current = onMessage

  useEffect(() => {
    let cancelled = false

    function connect() {
      if (cancelled) return
      setStatus('connecting')
      const ws = new WebSocket(url)
      wsRef.current = ws

      ws.onopen = () => {
        if (cancelled) return
        setStatus('connected')
      }

      ws.onmessage = (event) => {
        if (cancelled) return
        try {
          const data = JSON.parse(event.data) as NewsEvent
          setLastMessage(data)
          onMessageRef.current?.(data)
        } catch {
          // ignore parse errors
        }
      }

      ws.onclose = () => {
        wsRef.current = null
        if (cancelled) return
        setStatus('disconnected')
        reconnectTimeoutRef.current = setTimeout(connect, reconnectIntervalMs)
      }

      ws.onerror = () => {
        if (cancelled) return
        setStatus('disconnected')
      }
    }

    connect()
    return () => {
      cancelled = true
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current)
        reconnectTimeoutRef.current = null
      }
      if (wsRef.current) {
        wsRef.current.close()
        wsRef.current = null
      }
      setStatus('disconnected')
    }
  }, [url, reconnectIntervalMs])

  return { status, lastMessage }
}
