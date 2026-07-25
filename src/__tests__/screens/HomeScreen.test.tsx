import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HomeScreen } from '../../screens/HomeScreen'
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

describe('HomeScreen — delete aircraft', () => {
  afterEach(() => { localStorage.clear(); vi.restoreAllMocks() })

  it('renders the delete button as a trash icon and does not delete when cancelled', async () => {
    saveAircraft(makeAircraft())
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(
      <HomeScreen
        onNewAircraft={vi.fn()} onEditAircraft={vi.fn()} onDuplicateAircraft={vi.fn()}
        onNewDossier={vi.fn()} onOpenDossier={vi.fn()} onOpenAerodromeDb={vi.fn()}
      />
    )
    const deleteButton = screen.getByRole('button', { name: /supprimer dr400/i })
    expect(deleteButton.querySelector('svg')).toBeInTheDocument()
    await userEvent.click(deleteButton)
    expect(window.confirm).toHaveBeenCalledWith('Supprimer cet avion ?')
    expect(screen.getByText('DR400')).toBeInTheDocument()
  })

  it('deletes the aircraft when the confirmation is accepted', async () => {
    saveAircraft(makeAircraft())
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(
      <HomeScreen
        onNewAircraft={vi.fn()} onEditAircraft={vi.fn()} onDuplicateAircraft={vi.fn()}
        onNewDossier={vi.fn()} onOpenDossier={vi.fn()} onOpenAerodromeDb={vi.fn()}
      />
    )
    await userEvent.click(screen.getByRole('button', { name: /supprimer dr400/i }))
    expect(screen.queryByText('DR400')).not.toBeInTheDocument()
  })
})
