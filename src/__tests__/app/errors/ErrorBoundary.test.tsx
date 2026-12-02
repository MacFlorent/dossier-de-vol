import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ErrorBoundary } from '@/app/errors/ErrorBoundary'
import { subscribeToErrors } from '@/app/errors/errorReporter'
import { logger } from '@/utils/logger'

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
})
