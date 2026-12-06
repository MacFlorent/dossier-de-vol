import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { ReactElement } from 'react'
import { render, screen } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import userEvent from '@testing-library/user-event'

import { AddPerfAerodromeModal } from '@/features/dossier/perf/AddPerfAerodromeModal'
import { aerodromeRepository } from '@/lib/database'
import { resetDatabase } from '@/__tests__/fixtures/database'
import { makeAerodrome } from '@/__tests__/fixtures/aerodrome'
import { createTestQueryClient } from '@/__tests__/renderWithRouter'

function renderModal(ui: ReactElement) {
  return render(<QueryClientProvider client={createTestQueryClient()}>{ui}</QueryClientProvider>)
}

beforeEach(async () => {
  await resetDatabase()
  await aerodromeRepository.saveMany([makeAerodrome(), makeAerodrome({ icao: 'LFPO', name: 'Paris Orly' })])
})

describe('AddPerfAerodromeModal', () => {
  it('shows no suggestions before typing', () => {
    renderModal(<AddPerfAerodromeModal excluded={[]} onAdd={vi.fn()} onClose={vi.fn()} />)
    expect(screen.queryByText('LFPN')).not.toBeInTheDocument()
  })

  it('filters suggestions by ICAO prefix', async () => {
    renderModal(<AddPerfAerodromeModal excluded={[]} onAdd={vi.fn()} onClose={vi.fn()} />)
    await userEvent.type(screen.getByPlaceholderText(/ICAO ou nom/i), 'LFPN')
    expect(await screen.findByText('LFPN')).toBeInTheDocument()
    expect(screen.queryByText('LFPO')).not.toBeInTheDocument()
  })

  it('excludes aerodromes already tabbed', async () => {
    renderModal(<AddPerfAerodromeModal excluded={['LFPN']} onAdd={vi.fn()} onClose={vi.fn()} />)
    await userEvent.type(screen.getByPlaceholderText(/ICAO ou nom/i), 'LF')
    expect(await screen.findByText('LFPO')).toBeInTheDocument()
    expect(screen.queryByText('LFPN')).not.toBeInTheDocument()
  })

  it('calls onAdd with the chosen ICAO', async () => {
    const onAdd = vi.fn()
    renderModal(<AddPerfAerodromeModal excluded={[]} onAdd={onAdd} onClose={vi.fn()} />)
    await userEvent.type(screen.getByPlaceholderText(/ICAO ou nom/i), 'LFPN')
    await userEvent.click(await screen.findByText('LFPN'))
    expect(onAdd).toHaveBeenCalledWith('LFPN')
  })

  it('calls onClose when clicking the backdrop', async () => {
    const onClose = vi.fn()
    const { container } = renderModal(<AddPerfAerodromeModal excluded={[]} onAdd={vi.fn()} onClose={onClose} />)
    await userEvent.click(container.firstChild as Element)
    expect(onClose).toHaveBeenCalledOnce()
  })
})
