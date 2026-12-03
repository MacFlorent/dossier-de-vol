import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { aircraftRepository } from '@/lib/database'
import { ChangeAircraftModal } from '@/components/ui/ChangeAircraftModal'
import { renderWithRouter } from '../renderWithRouter'
import { resetDatabase } from '../fixtures/database'
import { makeAircraft } from '../fixtures/aircraft'

const current = () => makeAircraft({ id: 'ac-1', registration: 'F-GABC', type: 'DR400' })
const other = () => makeAircraft({ id: 'ac-2', registration: 'F-GXYZ', type: 'C172' })

beforeEach(resetDatabase)

describe('ChangeAircraftModal', () => {
  it('lists fleet aircraft excluding the current one', async () => {
    await aircraftRepository.saveMany([current(), other()])
    renderWithRouter(<ChangeAircraftModal currentAircraftId="ac-1" onConfirm={vi.fn()} onClose={vi.fn()} />)
    expect(await screen.findByText('F-GXYZ · C172')).toBeInTheDocument()
    expect(screen.queryByText('F-GABC · DR400')).not.toBeInTheDocument()
  })

  it('shows a message when the fleet has no other aircraft', async () => {
    await aircraftRepository.save(current())
    renderWithRouter(<ChangeAircraftModal currentAircraftId="ac-1" onConfirm={vi.fn()} onClose={vi.fn()} />)
    expect(await screen.findByText('Aucun autre avion dans la flotte.')).toBeInTheDocument()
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
