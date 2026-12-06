import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import userEvent from '@testing-library/user-event'
import { AddAerodromeModal } from '@/features/dossier/branches/AddAerodromeModal'
import { createTestQueryClient } from '@/__tests__/renderWithRouter'

describe('AddAerodromeModal', () => {
  it('free identifier mode adds the normalized ICAO', async () => {
    const onAdd = vi.fn()
    const onClose = vi.fn()
    render(
      <QueryClientProvider client={createTestQueryClient()}>
        <AddAerodromeModal onAdd={onAdd} onClose={onClose} />
      </QueryClientProvider>,
    )
    await userEvent.click(screen.getByText('Identifiant libre'))
    await userEvent.type(screen.getByPlaceholderText('Identifiant (ex: LFXX)'), 'lfxx')
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }))
    expect(onAdd).toHaveBeenCalledWith({ icao: 'LFXX', role: 'OVERFLY' })
    expect(onClose).toHaveBeenCalled()
  })
})
