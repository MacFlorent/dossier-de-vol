import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { aircraftRepository } from '@/lib/database'
import { ChangeAircraftModal } from '@/features/dossier/ChangeAircraftModal'
import { renderWithRouter } from '@/__tests__/renderWithRouter'
import { resetDatabase } from '@/__tests__/fixtures/database'
import { makeAircraft } from '@/__tests__/fixtures/aircraft'

const current = () => makeAircraft({ id: 'ac-1', registration: 'F-GABC', type: 'DR400' })
const other = () => makeAircraft({ id: 'ac-2', registration: 'F-GXYZ', type: 'C172' })

beforeEach(resetDatabase)

describe('ChangeAircraftModal', () => {
  it('lists the current aircraft first with « Recharger depuis la flotte », then the others', async () => {
    await aircraftRepository.saveMany([other(), current()])
    renderWithRouter(<ChangeAircraftModal currentAircraftId="ac-1" onConfirm={vi.fn()} onClose={vi.fn()} />)
    expect(await screen.findByText('F-GXYZ · C172')).toBeInTheDocument()
    const buttons = screen.getAllByRole('button')
    expect(buttons[0]).toHaveTextContent('F-GABC · DR400')
    expect(buttons[0]).toHaveTextContent('Recharger depuis la flotte')
    expect(buttons[1]).toHaveTextContent('F-GXYZ · C172')
    expect(buttons[1]).not.toHaveTextContent('Recharger depuis la flotte')
  })

  it('reloads the current aircraft: confirm calls onConfirm with the fleet copy', async () => {
    const fleetCopy = makeAircraft({ id: 'ac-1', registration: 'F-GABC', type: 'DR400', regimes: [{ label: 'Eco', tasKt: 90, fuelBurnLH: 20 }] })
    await aircraftRepository.save(fleetCopy)
    const onConfirm = vi.fn()
    renderWithRouter(<ChangeAircraftModal currentAircraftId="ac-1" onConfirm={onConfirm} onClose={vi.fn()} />)
    await userEvent.click(await screen.findByText('Recharger depuis la flotte'))
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer' }))
    expect(onConfirm).toHaveBeenCalledWith(fleetCopy)
  })

  it('shows a message when the fleet is empty', async () => {
    renderWithRouter(<ChangeAircraftModal currentAircraftId="ac-1" onConfirm={vi.fn()} onClose={vi.fn()} />)
    expect(await screen.findByText('Aucun avion dans la flotte.')).toBeInTheDocument()
  })

  it('shows TAS and autonomie for each candidate aircraft', async () => {
    await aircraftRepository.save(current())
    await aircraftRepository.save(makeAircraft({
      id: 'ac-2', registration: 'F-GXYZ', type: 'C172',
      regimes: [{ label: '75%', tasKt: 110, fuelBurnLH: 28 }],
      wb: {
        emptyWeightPoint: { weightKg: 620, armMm: 810 },
        stations: [{ name: 'Carburant', armMm: 810, kind: 'fuel', capacityL: 140 }],
        envelopePoints: [],
      },
    }))
    renderWithRouter(<ChangeAircraftModal currentAircraftId="ac-1" onConfirm={vi.fn()} onClose={vi.fn()} />)
    // 140L / 28L/h = 5h -> formatDuration(300) = "5h00"
    expect(await screen.findByText(/110 kt · 5h00 autonomie/)).toBeInTheDocument()
  })

  it('shows only the label of a candidate without regime nor wb', async () => {
    await aircraftRepository.save(makeAircraft({ id: 'ac-2', registration: 'F-GXYZ', type: 'C172', regimes: [], wb: undefined }))
    renderWithRouter(<ChangeAircraftModal currentAircraftId="ac-1" onConfirm={vi.fn()} onClose={vi.fn()} />)
    expect(await screen.findByText('F-GXYZ · C172')).toBeInTheDocument()
    expect(screen.queryByText(/kt|autonomie/)).not.toBeInTheDocument()
  })

  it('asks for confirmation before calling onConfirm with the aircraft', async () => {
    const target = other()
    await aircraftRepository.saveMany([current(), target])
    const onConfirm = vi.fn()
    renderWithRouter(<ChangeAircraftModal currentAircraftId="ac-1" onConfirm={onConfirm} onClose={vi.fn()} />)
    await userEvent.click(await screen.findByText('F-GXYZ · C172'))
    expect(screen.getByText(/Changer l'avion pour/)).toBeInTheDocument()
    expect(onConfirm).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer' }))
    expect(onConfirm).toHaveBeenCalledWith(target)
  })

  it('returns to the fleet list when Annuler is clicked, without confirming', async () => {
    await aircraftRepository.saveMany([current(), other()])
    const onConfirm = vi.fn()
    renderWithRouter(<ChangeAircraftModal currentAircraftId="ac-1" onConfirm={onConfirm} onClose={vi.fn()} />)
    await userEvent.click(await screen.findByText('F-GXYZ · C172'))
    await userEvent.click(screen.getByRole('button', { name: 'Annuler' }))
    expect(screen.queryByText(/Changer l'avion pour/)).not.toBeInTheDocument()
    expect(onConfirm).not.toHaveBeenCalled()
  })
})
