import { describe, it, expect, vi, afterEach } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AircraftScreen } from '../../features/fleet/AircraftScreen'
import { saveAircraft } from '../../lib/storage'
import { renderWithRouter } from '../renderWithRouter'
import type { Aircraft } from '../../types'

function makeAircraft(overrides: Partial<Aircraft> = {}): Aircraft {
  return {
    id: 'ac-1', name: 'DR400', registration: 'F-GABC',
    characteristics: { regimes: [{ label: '75%', speed: 120, fuelBurn: 30 }] },
    massBalance: { emptyWeight: 600, emptyArm: 800, stations: [], envelopePoints: [] },
    performance: {
      toTable: { weights: [750], pressureAltitudes: [0], oats: [15], values: [[[300]]] },
      ldgTable: { weights: [750], pressureAltitudes: [0], oats: [15], values: [[[300]]] },
    },
    ...overrides,
  }
}

afterEach(() => { localStorage.clear(); vi.restoreAllMocks() })

describe('AircraftScreen', () => {
  it('lists fleet aircraft with registration/speed/fuel-burn summary', () => {
    saveAircraft(makeAircraft())
    renderWithRouter(<AircraftScreen />)
    expect(screen.getByText('DR400')).toBeInTheDocument()
    expect(screen.getByText(/F-GABC · 120kt · 30L\/h/)).toBeInTheDocument()
  })

  it('filters by name or registration via the search box', async () => {
    saveAircraft(makeAircraft({ id: 'ac-1', name: 'DR400', registration: 'F-GABC' }))
    saveAircraft(makeAircraft({ id: 'ac-2', name: 'Cessna 172', registration: 'F-GXYZ' }))
    renderWithRouter(<AircraftScreen />)
    await userEvent.type(screen.getByPlaceholderText('Rechercher nom ou immatriculation...'), 'cessna')
    expect(screen.queryByText('DR400')).not.toBeInTheDocument()
    expect(screen.getByText('Cessna 172')).toBeInTheDocument()
  })

  it('navigates to the aircraft editor when "Modifier" is clicked', async () => {
    saveAircraft(makeAircraft())
    const { location } = renderWithRouter(<AircraftScreen />)
    await userEvent.click(screen.getByRole('button', { name: 'Modifier' }))
    expect(location()).toBe('/aircraft/ac-1')
  })

  it('navigates to the duplicate editor for the aircraft when "Dupliquer" is clicked', async () => {
    saveAircraft(makeAircraft())
    const { location } = renderWithRouter(<AircraftScreen />)
    await userEvent.click(screen.getByRole('button', { name: 'Dupliquer' }))
    expect(location()).toBe('/aircraft/new?duplicate=ac-1')
  })

  it('deletes an aircraft via its delete button after confirmation', async () => {
    saveAircraft(makeAircraft())
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    renderWithRouter(<AircraftScreen />)
    await userEvent.click(screen.getByRole('button', { name: /supprimer dr400/i }))
    expect(screen.queryByText('DR400')).not.toBeInTheDocument()
  })

  it('shows an empty-fleet state with a link to create the first aircraft', () => {
    renderWithRouter(<AircraftScreen />)
    expect(screen.getByText('Aucun avion configuré')).toBeInTheDocument()
  })

  it('navigates to the new-aircraft editor when "+ Nouvel avion" is clicked', async () => {
    saveAircraft(makeAircraft())
    const { location } = renderWithRouter(<AircraftScreen />)
    await userEvent.click(screen.getByRole('button', { name: '+ Nouvel avion' }))
    expect(location()).toBe('/aircraft/new')
  })
})

describe('AircraftScreen — fleet import validation', () => {
  it('filters out a malformed aircraft entry and opens the import modal with only the valid one', async () => {
    const { container } = renderWithRouter(<AircraftScreen />)
    const validAircraft = makeAircraft({ id: 'ac-valid', name: 'DR400', registration: 'F-GVAL' })
    const malformedAircraft = {
      id: 'ac-bad', name: 'Broken', registration: 'F-GBAD',
      characteristics: {}, // missing regimes
      massBalance: { emptyWeight: 600, emptyArm: 800, envelopePoints: [] }, // missing stations
      performance: validAircraft.performance,
    }
    const payload = JSON.stringify({ version: 1, aircraft: [validAircraft, malformedAircraft] })
    const file = new File([payload], 'flotte.json', { type: 'application/json' })
    const input = container.querySelector('input[type="file"]') as HTMLInputElement

    await userEvent.upload(input, file)

    expect(await screen.findByText(/1 avion trouvé/)).toBeInTheDocument()
    expect(screen.getByText('DR400')).toBeInTheDocument()
    expect(screen.queryByText('Broken')).not.toBeInTheDocument()
  })

  it('shows an error instead of opening the import modal when every entry is malformed', async () => {
    const { container } = renderWithRouter(<AircraftScreen />)
    const malformedAircraft = {
      id: 'ac-bad', name: 'Broken', registration: 'F-GBAD',
      characteristics: {},
      massBalance: { emptyWeight: 600, emptyArm: 800, envelopePoints: [] },
    }
    const payload = JSON.stringify({ version: 1, aircraft: [malformedAircraft] })
    const file = new File([payload], 'flotte.json', { type: 'application/json' })
    const input = container.querySelector('input[type="file"]') as HTMLInputElement

    await userEvent.upload(input, file)

    expect(await screen.findByText('Fichier de flotte invalide — aucun avion valide dans le fichier')).toBeInTheDocument()
    expect(screen.queryByText(/avion trouvé/)).not.toBeInTheDocument()
  })
})
