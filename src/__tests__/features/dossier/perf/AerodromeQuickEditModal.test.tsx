import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { ReactElement } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { AerodromeQuickEditModal } from '@/features/dossier/perf/AerodromeQuickEditModal'
import { aerodromeRepository } from '@/lib/database'
import { resetDatabase } from '@/__tests__/fixtures/database'
import { makeAerodrome } from '@/__tests__/fixtures/aerodrome'
import { createTestQueryClient } from '@/__tests__/renderWithRouter'

function renderModal(ui: ReactElement) {
  return render(<QueryClientProvider client={createTestQueryClient()}>{ui}</QueryClientProvider>)
}

describe('AerodromeQuickEditModal', () => {
  beforeEach(async () => {
    await resetDatabase()
    await aerodromeRepository.save(makeAerodrome({ name: 'Toussus' }))
  })

  it('shows the aerodrome name pre-filled from the database', async () => {
    renderModal(<AerodromeQuickEditModal icao="LFPN" onClose={vi.fn()} />)
    expect(await screen.findByDisplayValue('Toussus')).toBeInTheDocument()
  })

  it('opens an empty form for an unknown ICAO: no 0 in position or elevation', async () => {
    renderModal(<AerodromeQuickEditModal icao="LFXX" onClose={vi.fn()} />)
    expect(await screen.findByLabelText('Nom')).toHaveValue('')
    expect(screen.getByLabelText('OACI')).toHaveValue('LFXX')
    expect(screen.getByLabelText('Latitude (°)')).toHaveValue(null)
    expect(screen.getByLabelText('Longitude (°)')).toHaveValue(null)
    expect(screen.getByLabelText('Élévation (ft)')).toHaveValue(null)
  })

  it('saves an unknown aerodrome without position, then closes', async () => {
    const onClose = vi.fn()
    renderModal(<AerodromeQuickEditModal icao="LFXX" onClose={onClose} />)
    await userEvent.type(await screen.findByLabelText('Nom'), 'Terrain privé')
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await vi.waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    const saved = await aerodromeRepository.get('LFXX')
    expect(saved?.name).toBe('Terrain privé')
    expect(saved).not.toHaveProperty('position')
    expect(saved).not.toHaveProperty('elevationFt')
  })

  it('saves the changed name of a known aerodrome', async () => {
    const onClose = vi.fn()
    renderModal(<AerodromeQuickEditModal icao="LFPN" onClose={onClose} />)
    const name = await screen.findByDisplayValue('Toussus')
    await userEvent.clear(name)
    await userEvent.type(name, 'Toussus-le-Noble')
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await vi.waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect((await aerodromeRepository.get('LFPN'))?.name).toBe('Toussus-le-Noble')
  })

  it('opens the stored aerodrome for a non-normalized ICAO', async () => {
    renderModal(<AerodromeQuickEditModal icao="lf pn" onClose={vi.fn()} />)
    expect(await screen.findByDisplayValue('Toussus')).toBeInTheDocument()
  })

  it('calls onClose without saving when cancelling', async () => {
    const onClose = vi.fn()
    renderModal(<AerodromeQuickEditModal icao="LFXX" onClose={onClose} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Annuler' }))
    expect(onClose).toHaveBeenCalledOnce()
    expect(await aerodromeRepository.get('LFXX')).toBeUndefined()
  })
})
