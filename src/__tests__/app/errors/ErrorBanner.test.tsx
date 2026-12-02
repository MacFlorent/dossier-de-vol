import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ErrorBanner } from '@/app/errors/ErrorBanner'
import { reportError } from '@/app/errors/errorReporter'
import { logger } from '@/utils/logger'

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
})
