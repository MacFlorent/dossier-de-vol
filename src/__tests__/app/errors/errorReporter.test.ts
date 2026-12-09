import { afterEach, describe, expect, it, vi } from 'vitest'
import { installGlobalErrorHandlers, reportError, subscribeToErrors } from '@/app/errors/errorReporter'
import { logger } from '@/lib/utils/logger'

describe('errorReporter', () => {
  const cleanups: Array<() => void> = []
  afterEach(() => {
    cleanups.splice(0).forEach(fn => fn())
    vi.restoreAllMocks()
  })

  function setup() {
    vi.spyOn(logger, 'error').mockImplementation(() => {})
    const listener = vi.fn()
    cleanups.push(subscribeToErrors(listener))
    return listener
  }

  it('notifie les abonnés avec une Error', () => {
    const listener = setup()
    reportError('boom', 'query')
    const reported = listener.mock.calls[0][0]
    expect(reported.error).toBeInstanceOf(Error)
    expect(reported.error.message).toBe('boom')
    expect(reported.source).toBe('query')
    expect(reported.at).toBeInstanceOf(Date)
  })

  it('ne notifie plus après désabonnement', () => {
    vi.spyOn(logger, 'error').mockImplementation(() => {})
    const listener = vi.fn()
    const unsubscribe = subscribeToErrors(listener)
    unsubscribe()
    reportError(new Error('x'), 'query')
    expect(listener).not.toHaveBeenCalled()
  })

  it('appelle logger.error', () => {
    const spy = vi.spyOn(logger, 'error').mockImplementation(() => {})
    reportError(new Error('x'), 'mutation')
    expect(spy).toHaveBeenCalled()
  })

  it('capte les erreurs window', () => {
    const listener = setup()
    cleanups.push(installGlobalErrorHandlers(window))
    window.dispatchEvent(new ErrorEvent('error', { error: new Error('x') }))
    expect(listener).toHaveBeenCalledWith(expect.objectContaining({ source: 'window' }))
    expect(listener.mock.calls[0][0].error.message).toBe('x')
  })

  it('capte les rejets non gérés', () => {
    const listener = setup()
    cleanups.push(installGlobalErrorHandlers(window))
    window.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: new Error('async') }))
    expect(listener.mock.calls[0][0].error.message).toBe('async')
    expect(listener.mock.calls[0][0].source).toBe('window')
  })

  it('la désinstallation retire les écouteurs', () => {
    const listener = setup()
    const uninstall = installGlobalErrorHandlers(window)
    uninstall()
    // jsdom signale sinon l'erreur non interceptée au runner de tests.
    const swallow = (e: Event) => e.preventDefault()
    window.addEventListener('error', swallow)
    window.dispatchEvent(new ErrorEvent('error', { error: new Error('x'), cancelable: true }))
    window.removeEventListener('error', swallow)
    window.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: new Error('y') }))
    expect(listener).not.toHaveBeenCalled()
  })
})
