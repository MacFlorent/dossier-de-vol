import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { aircraftRepository } from '@/lib/database'
import { NewDossierModal } from '@/features/home/NewDossierModal'
import { renderWithRouter } from '@/__tests__/renderWithRouter'
import { resetDatabase } from '@/__tests__/fixtures/database'
import { makeAircraft } from '@/__tests__/fixtures/aircraft'

beforeEach(resetDatabase)

describe('NewDossierModal', () => {
  it('lists the stored fleet with label, speed and autonomie', async () => {
    await aircraftRepository.save(makeAircraft())
    renderWithRouter(<NewDossierModal onSelect={vi.fn()} onClose={vi.fn()} />)
    expect(await screen.findByText('F-BPCT · DR400-120')).toBeInTheDocument()
    // 110 L / 25 L/h = 4.4 h -> formatDuration(264) = "4h24"
    expect(screen.getByText(/115 kt · 4h24 autonomie/)).toBeInTheDocument()
  })

  it('shows only the label when speed and autonomie are unknown', async () => {
    await aircraftRepository.save(makeAircraft({ regimes: [], wb: undefined }))
    renderWithRouter(<NewDossierModal onSelect={vi.fn()} onClose={vi.fn()} />)
    expect(await screen.findByText('F-BPCT · DR400-120')).toBeInTheDocument()
    expect(screen.queryByText(/autonomie|kt/)).not.toBeInTheDocument()
  })

  it('calls onSelect with the aircraft object when clicked — no confirm step', async () => {
    const aircraft = makeAircraft()
    await aircraftRepository.save(aircraft)
    const onSelect = vi.fn()
    renderWithRouter(<NewDossierModal onSelect={onSelect} onClose={vi.fn()} />)
    await userEvent.click(await screen.findByText('F-BPCT · DR400-120'))
    expect(onSelect).toHaveBeenCalledWith(aircraft)
  })

  it('shows an empty-fleet message when there is no aircraft', async () => {
    renderWithRouter(<NewDossierModal onSelect={vi.fn()} onClose={vi.fn()} />)
    expect(await screen.findByText(/Aucun avion dans la flotte/)).toBeInTheDocument()
  })
})
