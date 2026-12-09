import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ErrorBoundary } from '@/app/errors/ErrorBoundary'
import userEvent from '@testing-library/user-event'
import { subscribeToErrors } from '@/app/errors/errorReporter'
import { logger } from '@/lib/utils/logger'

function Bomb(): never {
  throw new Error('kaboom')
}

describe('ErrorBoundary', () => {
  afterEach(() => vi.restoreAllMocks())

  it('affiche le repli et signale une erreur render', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(logger, 'error').mockImplementation(() => {})
    const listener = vi.fn()
    const unsubscribe = subscribeToErrors(listener)
    render(<ErrorBoundary><Bomb /></ErrorBoundary>)
    unsubscribe()
    expect(screen.getByText('Une erreur est survenue')).toBeInTheDocument()
    expect(screen.getByText('kaboom')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Recharger' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: "Retour à l'accueil" })).toBeInTheDocument()
    expect(listener).toHaveBeenCalledWith(expect.objectContaining({ source: 'render' }))
  })

  it("se réinitialise avec « Retour à l'accueil »", async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(logger, 'error').mockImplementation(() => {})
    let shouldThrow = true
    function Flaky() {
      if (shouldThrow) throw new Error('une seule fois')
      return <p>Contenu normal</p>
    }
    window.location.hash = '#/ailleurs'
    render(<ErrorBoundary><Flaky /></ErrorBoundary>)
    // React rejoue le rendu fautif ; on ne « répare » l'enfant qu'une fois le repli affiché.
    expect(screen.getByText('Une erreur est survenue')).toBeInTheDocument()
    shouldThrow = false
    await userEvent.click(screen.getByRole('button', { name: "Retour à l'accueil" }))
    expect(window.location.hash).toBe('#/')
    expect(screen.getByText('Contenu normal')).toBeInTheDocument()
    expect(screen.queryByText('Une erreur est survenue')).not.toBeInTheDocument()
  })
})
