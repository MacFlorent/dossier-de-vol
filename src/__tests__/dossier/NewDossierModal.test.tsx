import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NewDossierModal } from '../../features/dossier/NewDossierModal'
import { saveAircraft } from '../../lib/storage'
import type { Aircraft } from '../../types'

function makeAircraft(overrides: Partial<Aircraft> = {}): Aircraft {
  return {
    id: 'ac-1', name: 'DR400', registration: 'F-GABC',
    characteristics: { regimes: [{ label: '75%', speed: 120, fuelBurn: 30 }] },
    massBalance: {
      emptyWeight: 600, emptyArm: 800,
      stations: [{ name: 'Carburant', arm: 800, kind: 'fuel', capacityL: 120 }],
      envelopePoints: [],
    },
    performance: {
      toTable: { weights: [750], pressureAltitudes: [0], oats: [15], values: [[[300]]] },
      ldgTable: { weights: [750], pressureAltitudes: [0], oats: [15], values: [[[300]]] },
    },
    ...overrides,
  }
}

afterEach(() => localStorage.clear())

describe('NewDossierModal', () => {
  it('lists all fleet aircraft with speed and autonomie', () => {
    saveAircraft(makeAircraft())
    render(<NewDossierModal onSelect={vi.fn()} onClose={vi.fn()} />)
    expect(screen.getByText('DR400')).toBeInTheDocument()
    // 120L / 30L/h = 4h -> formatDuration(240) = "4h00"
    expect(screen.getByText(/120 kt · 4h00 autonomie/)).toBeInTheDocument()
  })

  it('calls onSelect immediately when an aircraft is clicked — no confirm step', async () => {
    saveAircraft(makeAircraft())
    const onSelect = vi.fn()
    render(<NewDossierModal onSelect={onSelect} onClose={vi.fn()} />)
    await userEvent.click(screen.getByText('DR400'))
    expect(onSelect).toHaveBeenCalledWith('ac-1')
  })

  it('shows an empty-fleet message when there is no aircraft', () => {
    render(<NewDossierModal onSelect={vi.fn()} onClose={vi.fn()} />)
    expect(screen.getByText(/Aucun avion dans la flotte/)).toBeInTheDocument()
  })
})
