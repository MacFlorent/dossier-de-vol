const PREFIX = '[ DdV ]'

function write(level: 'debug' | 'info' | 'warn' | 'error', message: string, context?: unknown): void {
  const args = context === undefined ? [PREFIX, message] : [PREFIX, message, context]
  console[level](...args)
}

export const logger = {
  debug(message: string, context?: unknown): void {
    if (import.meta.env.DEV) write('debug', message, context)
  },
  info(message: string, context?: unknown): void {
    if (import.meta.env.DEV) write('info', message, context)
  },
  warn(message: string, context?: unknown): void {
    write('warn', message, context)
  },
  error(message: string, context?: unknown): void {
    write('error', message, context)
  },
}
