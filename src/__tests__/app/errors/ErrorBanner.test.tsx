import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ErrorBanner } from '@/app/errors/ErrorBanner'
import { installGlobalErrorHandlers, reportError } from '@/app/errors/errorReporter'
import { logger } from '@/lib/utils/logger'

describe('ErrorBanner', () => {
  afterEach(() => vi.restoreAllMocks())

  it('affiche puis ferme une erreur hors rendu', async () => {
    vi.spyOn(logger, 'error').mockImplementation(() => {})
    render(<ErrorBanner />)
    act(() => reportError(new Error('Échec'), 'mutation'))
    expect(screen.getByRole('alert')).toHaveTextContent('Échec')
    await userEvent.click(screen.getByRole('button', { name: 'Fermer' }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it("n'affiche rien pour une erreur render", () => {
    vi.spyOn(logger, 'error').mockImplementation(() => {})
    render(<ErrorBanner />)
    act(() => reportError(new Error('Échec'), 'render'))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('affiche un bandeau pour un rejet de promesse non géré', async () => {
    vi.spyOn(logger, 'error').mockImplementation(() => {})
    const uninstall = installGlobalErrorHandlers(window)
    try {
      render(<><ErrorBanner /><p>Contenu de l'app</p></>)
      act(() => {
        window.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: new Error('async') }))
      })
      expect(screen.getByRole('alert')).toHaveTextContent('async')
      expect(screen.getByText("Contenu de l'app")).toBeInTheDocument()
      await userEvent.click(screen.getByRole('button', { name: 'Fermer' }))
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    } finally {
      uninstall()
    }
  })
})
