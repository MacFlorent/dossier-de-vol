import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AircraftScreen } from '../../features/fleet/AircraftScreen'
import { saveAircraft } from '../../lib/storage'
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
    render(<AircraftScreen onNewAircraft={vi.fn()} onEditAircraft={vi.fn()} onDuplicateAircraft={vi.fn()} />)
    expect(screen.getByText('DR400')).toBeInTheDocument()
    expect(screen.getByText(/F-GABC · 120kt · 30L\/h/)).toBeInTheDocument()
  })

  it('filters by name or registration via the search box', async () => {
    saveAircraft(makeAircraft({ id: 'ac-1', name: 'DR400', registration: 'F-GABC' }))
    saveAircraft(makeAircraft({ id: 'ac-2', name: 'Cessna 172', registration: 'F-GXYZ' }))
    render(<AircraftScreen onNewAircraft={vi.fn()} onEditAircraft={vi.fn()} onDuplicateAircraft={vi.fn()} />)
    await userEvent.type(screen.getByPlaceholderText('Rechercher nom ou immatriculation...'), 'cessna')
    expect(screen.queryByText('DR400')).not.toBeInTheDocument()
    expect(screen.getByText('Cessna 172')).toBeInTheDocument()
  })

  it('calls onEditAircraft when "Modifier" is clicked', async () => {
    saveAircraft(makeAircraft())
    const onEditAircraft = vi.fn()
    render(<AircraftScreen onNewAircraft={vi.fn()} onEditAircraft={onEditAircraft} onDuplicateAircraft={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Modifier' }))
    expect(onEditAircraft).toHaveBeenCalledWith('ac-1')
  })

  it('calls onDuplicateAircraft with the aircraft when "Dupliquer" is clicked', async () => {
    saveAircraft(makeAircraft())
    const onDuplicateAircraft = vi.fn()
    render(<AircraftScreen onNewAircraft={vi.fn()} onEditAircraft={vi.fn()} onDuplicateAircraft={onDuplicateAircraft} />)
    await userEvent.click(screen.getByRole('button', { name: 'Dupliquer' }))
    expect(onDuplicateAircraft).toHaveBeenCalledWith(expect.objectContaining({ id: 'ac-1' }))
  })

  it('deletes an aircraft via its delete button after confirmation', async () => {
    saveAircraft(makeAircraft())
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<AircraftScreen onNewAircraft={vi.fn()} onEditAircraft={vi.fn()} onDuplicateAircraft={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: /supprimer dr400/i }))
    expect(screen.queryByText('DR400')).not.toBeInTheDocument()
  })

  it('shows an empty-fleet state with a link to create the first aircraft', () => {
    render(<AircraftScreen onNewAircraft={vi.fn()} onEditAircraft={vi.fn()} onDuplicateAircraft={vi.fn()} />)
    expect(screen.getByText('Aucun avion configuré')).toBeInTheDocument()
  })

  it('calls onNewAircraft when "+ Nouvel avion" is clicked', async () => {
    saveAircraft(makeAircraft())
    const onNewAircraft = vi.fn()
    render(<AircraftScreen onNewAircraft={onNewAircraft} onEditAircraft={vi.fn()} onDuplicateAircraft={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: '+ Nouvel avion' }))
    expect(onNewAircraft).toHaveBeenCalled()
  })
})
