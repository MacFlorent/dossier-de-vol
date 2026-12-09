import { logger } from '@/lib/utils/logger'

export type ErrorSource = 'render' | 'query' | 'mutation' | 'window'

export interface ReportedError {
  error: Error
  source: ErrorSource
  at: Date
}

type Listener = (e: ReportedError) => void

const listeners = new Set<Listener>()

function toError(value: unknown): Error {
  return value instanceof Error ? value : new Error(String(value))
}

export function reportError(error: unknown, source: ErrorSource): void {
  const reported: ReportedError = { error: toError(error), source, at: new Date() }
  logger.error(`Erreur (${source}) : ${reported.error.message}`, reported.error)
  listeners.forEach(listener => listener(reported))
}

export function subscribeToErrors(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function installGlobalErrorHandlers(target: Window = window): () => void {
  const onError = (event: ErrorEvent) => reportError(event.error ?? event.message, 'window')
  const onRejection = (event: Event) => reportError((event as PromiseRejectionEvent).reason, 'window')
  target.addEventListener('error', onError)
  target.addEventListener('unhandledrejection', onRejection)
  return () => {
    target.removeEventListener('error', onError)
    target.removeEventListener('unhandledrejection', onRejection)
  }
}
