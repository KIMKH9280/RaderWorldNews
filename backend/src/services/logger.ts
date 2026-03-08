/**
 * Lightweight structured operational logging.
 * Fields: timestamp, level, component, message, and optional context.
 */

export type LogLevel = 'info' | 'warn' | 'error' | 'debug'

export type LogContext = {
  provider?: string
  fetchedCount?: number
  normalizedCount?: number
  deduplicatedCount?: number
  broadcastCount?: number
  connectionCount?: number
  message?: string
  error?: string
  [key: string]: unknown
}

function iso(): string {
  return new Date().toISOString()
}

function formatLine(level: LogLevel, component: string, message: string, ctx?: LogContext): string {
  const obj = {
    timestamp: iso(),
    level,
    component,
    message,
    ...(ctx && Object.keys(ctx).length > 0 ? ctx : {}),
  }
  return JSON.stringify(obj)
}

function write(level: LogLevel, component: string, message: string, ctx?: LogContext): void {
  const line = formatLine(level, component, message, ctx)
  if (level === 'error') {
    process.stderr.write(line + '\n')
  } else {
    process.stdout.write(line + '\n')
  }
}

export const logger = {
  info(component: string, message: string, ctx?: LogContext): void {
    write('info', component, message, ctx)
  },
  warn(component: string, message: string, ctx?: LogContext): void {
    write('warn', component, message, ctx)
  },
  error(component: string, message: string, ctx?: LogContext): void {
    write('error', component, message, ctx)
  },
  debug(component: string, message: string, ctx?: LogContext): void {
    write('debug', component, message, ctx)
  },
}
